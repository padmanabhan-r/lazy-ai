/**
 * The conversation engine behind every channel. A text comes in from a phone; the engine reads it against the
 * screen that phone is showing, answers what it can by itself (the next question of a form, a number that is not
 * on the list), and otherwise asks the model for the next screen and renders it into texts.
 */
import { num } from "./env";
import { describeTurn, type Brain, type PhotoReading, type Turn } from "./brain";
import { askField, currentField, fieldButtons, startForm, stepForm, type FormState } from "./form";
import { replyHint, type ChoiceItem, type FormSpec, type Interaction } from "./library";
import { DailyBudget, RateLimiter, senderLimiter, waitWords } from "./limits";
import { tag } from "./privacy";
import { systemPrompt } from "./prompt";
import { readCommand, readReply } from "./reply";
import { render, type Rendered } from "./render";
import type { ScreenAsk, ScreenBlock } from "./screen";
import { SessionStore, type Session } from "./session";
import { plainText, splitMessage } from "./sms";
import { styleFor, type Channel } from "./style";

export interface Inbound {
  channel: Channel;
  /** The sender's address on its channel: a phone number, "whatsapp:+1...", a Telegram chat id, a browser id. */
  from: string;
  text: string;
  /** The language the person reads, as BCP 47 ("hi", "kn", "en-IN"), when the channel knows it. */
  locale?: string;
  /** Their phone's time zone (IANA, "Europe/London"), when the channel knows it. */
  timeZone?: string;
  /** A photo the person showed, as a data URL. */
  image?: string;
  /** Write the last answer again, from the same place. */
  retry?: boolean;
}

export type Source = "screen" | "form" | "local" | "limited" | "busy" | "error";

export interface Outbound {
  messages: string[];
  /** Quick replies for channels that can show buttons. */
  buttons: string[];
  source: Source;
  /** The OpenUI Lang behind this reply, when one was written. */
  lang?: string;
  valid?: boolean;
  errors?: string[];
  note?: string;
  ms?: number;
  /** The screen as app blocks, for the app; the texts above are for text channels. */
  screen?: ScreenBlock[];
  /** What can be tapped: numbered choices, a yes or no, or the current question of a form. */
  choices?: { n: number; label: string }[];
  confirm?: { question: string };
  ask?: ScreenAsk;
  /** What the model looked up for this screen. */
  lookups?: string[];
}

export interface EngineOptions {
  brain: Brain;
  sessions?: SessionStore;
  limiter?: RateLimiter;
  budget?: DailyBudget;
  log?: (line: string) => void;
  /** Longest a text may be before it is cut, to keep a pasted essay from reaching the model. */
  maxInboundChars?: number;
  /** Reads photos; without it the engine says it can't. */
  photos?: PhotoReading;
}

const HELP =
  "Tap a number, or just type if you like. Text MENU to start over, STOP to stop.";
const STOPPED = "You won't hear from Lazy AI again. Text START any time to come back.";
const GARBLED = "That didn't work. Try again, or text MENU to start over.";
const BUSY = "One moment, still working on your last text.";
const OUT_OF_BUDGET = "Lazy AI has used up today's thinking. Try again tomorrow, or text MENU to see the home screen.";
const NO_PHOTOS = "Lazy AI can't look at photos here. Tap a choice or type instead.";
const BAD_PHOTO = "Lazy AI couldn't read that photo. Try again with more light, or type instead.";
const NOTHING_TO_RETRY = "Nothing to try again yet. Tap a choice to start.";
const TROUBLE = "Lazy AI couldn't reach its brain just now. Try again in a minute.";

export class Engine {
  readonly brain: Brain;
  readonly sessions: SessionStore;
  private readonly limiter: RateLimiter;
  private readonly budget: DailyBudget;
  private readonly log: (line: string) => void;
  private readonly maxInbound: number;
  private readonly system: string;
  private readonly photos?: PhotoReading;

  constructor(opts: EngineOptions) {
    this.brain = opts.brain;
    this.sessions = opts.sessions ?? new SessionStore();
    this.limiter = opts.limiter ?? senderLimiter();
    this.budget = opts.budget ?? new DailyBudget(num(process.env.MODEL_CALLS_PER_DAY, 1500));
    this.log = opts.log ?? (() => {});
    this.maxInbound = opts.maxInboundChars ?? 500;
    this.photos = opts.photos;
    this.system = systemPrompt({ tools: (opts.brain as { toolNames?: string[] }).toolNames ?? [], photos: !!opts.photos });
  }

  /** Whether a photo can be shown to this engine. */
  get readsPhotos(): boolean {
    return !!this.photos;
  }

  async handle(msg: Inbound): Promise<Outbound> {
    const t0 = performance.now();
    const who = tag(msg.from);
    // STOP means stop: nothing goes back to a stopped sender until they text START.
    const command = readCommand((msg.text ?? "").trim().slice(0, 40));
    if (command === "stop") {
      this.sessions.stop(msg.from);
      this.log(`${who} stopped`);
      return this.local(msg.channel, STOPPED, "local");
    }
    if (this.sessions.isStopped(msg.from)) {
      if (command !== "start") return this.local(msg.channel, "", "local");
      this.sessions.resume(msg.from);
    }
    const verdict = this.limiter.hit(msg.from);
    if (!verdict.ok) {
      this.log(`${who} limited`);
      const text = `That's a lot at once. Lazy AI will answer again in ${waitWords(verdict.retryMs)}.`;
      return this.local(msg.channel, verdict.tell ? text : "", "limited");
    }

    const text = (msg.text ?? "").trim().slice(0, this.maxInbound);
    if (!text && !msg.image && !msg.retry) return this.local(msg.channel, "Lazy AI reads text only. Text MENU to start.", "local");

    const session = this.sessions.get(msg.from);
    if (msg.locale) session.locale = msg.locale;
    if (msg.timeZone) session.timeZone = msg.timeZone;
    if (session.busy) return this.local(msg.channel, BUSY, "busy");

    const out = msg.retry
      ? await this.retry(session, msg.channel)
      : msg.image
        ? await this.photo(session, msg.channel, text, msg.image)
        : await this.respond(session, msg.channel, text);
    out.ms = Math.round(performance.now() - t0);
    this.log(`${who} ${out.source}${out.valid === false ? " invalid" : ""} ${out.ms}ms`);
    return out;
  }

  private async respond(session: Session, channel: Channel, text: string): Promise<Outbound> {
    const style = styleFor(channel);
    const reading = readReply(text, session.form ? undefined : session.screen?.interaction);

    if (reading.kind === "command" && reading.command === "help") return this.local(channel, HELP, "local", this.buttonsFor(session));
    if (reading.kind === "command" && (reading.command === "menu" || reading.command === "start" || reading.command === "stop")) {
      const fresh = this.sessions.reset(session.key);
      return this.ask(fresh, channel, { kind: "start", text });
    }

    // Halfway through a form: the engine asks the next question itself.
    if (session.form) {
      const step = stepForm(session.form, text, style);
      if (!step.done) return { ...this.local(channel, step.reply, "form", fieldButtons(session.form)), screen: session.screen?.blocks, ask: askOf(session.form), choices: [] };
      const title = session.form.spec.title;
      session.form = undefined;
      return this.ask(session, channel, { kind: "form", title, values: step.values });
    }

    if (!session.screen) return this.ask(session, channel, { kind: "start", text });

    switch (reading.kind) {
      case "missing": {
        const nums = session.screen.interaction.choices.map((c) => c.n);
        const confirm = !!session.screen.interaction.confirm;
        return this.local(channel, `There's no ${reading.n} on this one. ${replyHint(nums, confirm)}.`, "local", this.buttonsFor(session));
      }
      case "pick":
        return this.follow(session, channel, reading.choice);
      case "confirm": {
        const c = session.screen.interaction.confirm!;
        const does = reading.yes ? c.yes : c.no;
        if (does.kind === "start-over") return this.ask(this.sessions.reset(session.key), channel, { kind: "start", text });
        const message = does.kind === "assistant" ? does.message : reading.yes ? "Yes" : "No";
        return this.ask(session, channel, { kind: "confirm", yes: reading.yes, question: c.question, message });
      }
      default:
        return this.ask(session, channel, { kind: "text", text: reading.kind === "text" ? reading.text : text });
    }
  }

  /** Writes the last answer again: the same turn, from the same history and screen. */
  private async retry(session: Session, channel: Channel): Promise<Outbound> {
    const last = session.last;
    if (!last) return this.local(channel, NOTHING_TO_RETRY, "local", this.buttonsFor(session));
    session.history = structuredClone(last.history);
    session.screen = last.screen;
    session.form = last.form;
    return this.ask(session, channel, last.turn);
  }

  /** A photo is read into words first; the screen model then answers it like a text, with the photo's words beside. */
  private async photo(session: Session, channel: Channel, text: string, image: string): Promise<Outbound> {
    if (!this.photos) return this.local(channel, NO_PHOTOS, "local", this.buttonsFor(session));
    if (this.brain.live && !this.budget.take()) return this.local(channel, OUT_OF_BUDGET, "limited");
    let seen: string;
    session.busy = true;
    try {
      seen = await this.photos.read(image);
    } catch (e) {
      this.log(`${tag(session.key)} photo error: ${String(e).slice(0, 160)}`);
      return this.local(channel, BAD_PHOTO, "error", this.buttonsFor(session));
    } finally {
      session.busy = false;
    }
    if (!seen) return this.local(channel, BAD_PHOTO, "error", this.buttonsFor(session));
    session.form = undefined;
    return this.ask(session, channel, { kind: "text", text, photo: seen });
  }

  /** What picking a choice does: start over, show a link, or ask the model with the choice's message. */
  private follow(session: Session, channel: Channel, choice: ChoiceItem): Promise<Outbound> | Outbound {
    const does = choice.does;
    if (does.kind === "start-over") return this.ask(this.sessions.reset(session.key), channel, { kind: "start", text: "menu" });
    if (does.kind === "link") return this.local(channel, `${choice.label}: ${does.url}`, "local", this.buttonsFor(session));
    return this.ask(session, channel, { kind: "pick", n: choice.n, label: choice.label, message: does.message, context: does.context });
  }

  /** Asks the brain for the next screen, renders it, and moves the session onto it. */
  private async ask(session: Session, channel: Channel, turn: Turn): Promise<Outbound> {
    const prompt = describeTurn(turn, channel, session.locale, session.timeZone);
    session.last = { turn, history: structuredClone(session.history), screen: session.screen, form: session.form };
    session.busy = true;
    try {
      let rendered: Rendered | undefined;
      let note: string | undefined;
      let lookups: string[] | undefined;
      let ask = prompt;
      // A live model gets one more try, told what went wrong; a recording cannot change its answer.
      for (let attempt = 0; attempt < (this.brain.live ? 2 : 1); attempt++) {
        if (this.brain.live && !this.budget.take()) return this.local(channel, OUT_OF_BUDGET, "limited");
        const reply = await this.brain.write({ system: this.system, history: session.history, turn, prompt: ask, channel, memo: session.memo, timeZone: session.timeZone });
        note = reply.note;
        lookups = reply.lookups;
        rendered = render(reply.text, channel);
        if (rendered.drawn) break;
        const why = rendered.errors.join("; ").slice(0, 300) || "nothing to show";
        ask = `${prompt}\n\nYour last answer could not be drawn (${why}). Answer again with OpenUI Lang only, starting with root = Sms([`;
      }
      if (!rendered?.drawn) {
        return { ...this.local(channel, GARBLED, "error", this.buttonsFor(session)), lang: rendered?.source, valid: false, errors: rendered?.errors };
      }
      this.sessions.remember(session, prompt, rendered.source);
      const out = this.show(session, channel, rendered, note);
      return lookups?.length ? { ...out, lookups } : out;
    } catch (e) {
      this.log(`${tag(session.key)} model error: ${String(e).slice(0, 160)}`);
      return this.local(channel, TROUBLE, "error", this.buttonsFor(session));
    } finally {
      session.busy = false;
    }
  }

  /** Puts a rendered screen on the phone; a form on it starts with its first question. */
  private show(session: Session, channel: Channel, r: Rendered, note?: string): Outbound {
    const style = styleFor(channel);
    session.screen = { source: r.source, interaction: r.interaction, blocks: r.screen };
    let messages = r.messages;
    let buttons = this.buttonsFor(session);
    if (r.interaction.form) {
      session.form = startForm(withOwnHints(r.interaction.form, session.locale));
      const question = askField(session.form, style);
      const joiner = r.text.includes("\n") ? "\n\n" : "\n";
      const whole = style.finish([r.text, question].filter(Boolean).join(joiner));
      messages = splitMessage(whole, style.fits);
      buttons = fieldButtons(session.form);
    }
    const tap = session.form
      ? { ask: askOf(session.form), choices: [] }
      : {
          choices: r.interaction.choices.map((c) => ({ n: c.n, label: c.label })),
          confirm: r.interaction.confirm ? { question: r.interaction.confirm.question } : undefined,
        };
    return { messages, buttons, source: "screen", lang: r.source, valid: r.valid, errors: r.errors, note, screen: r.screen, ...tap };
  }

  private buttonsFor(session: Session): string[] {
    if (session.form) return fieldButtons(session.form);
    const i: Interaction | undefined = session.screen?.interaction;
    if (!i) return [];
    const buttons = i.choices.map((c) => `${c.n} ${c.label}`);
    if (i.confirm) buttons.push("YES", "NO");
    return buttons;
  }

  private local(channel: Channel, text: string, source: Source, buttons: string[] = []): Outbound {
    const style = styleFor(channel);
    const clean = channel === "sms" || channel === "web" ? plainText(text) : text.trim();
    return { messages: clean ? splitMessage(clean, style.fits) : [], buttons, source };
  }
}

/** A hint in another script is noise to someone reading English (the model sometimes copies an example). */
function withOwnHints(form: FormSpec, locale: string | undefined): FormSpec {
  if (locale && locale !== "en") return form;
  const foreign = /[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u;
  return { ...form, fields: form.fields.map((f) => (f.hint && foreign.test(f.hint) ? { ...f, hint: undefined } : f)) };
}

/** The form's current question, as the app asks it. */
function askOf(form: FormState): ScreenAsk | undefined {
  const field = currentField(form);
  if (!field) return undefined;
  return {
    question: field.question,
    kind: field.kind,
    ...(field.options?.length ? { options: field.options } : {}),
    ...(field.hint ? { hint: field.hint } : {}),
    step: form.index + 1,
    total: form.spec.fields.length,
    optional: !!field.optional,
    canGoBack: form.index > 0,
  };
}
