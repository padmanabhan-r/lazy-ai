/**
 * What writes the screens. In live use that is a model on Nebius Token Factory; in the sample it is a recorded
 * conversation; in tests it is a fake. All three answer the same question: given the conversation and what the
 * person just did, what is the next screen, in OpenUI Lang?
 */
import OpenAI from "openai";
import type { ChatTurn } from "./session";
import type { Channel } from "./style";
import { zoneCity, type ToolBox } from "./tools";

/** What the person just did, read against the screen on their phone. */
export type Turn =
  | { kind: "start"; text: string }
  | { kind: "pick"; n: number; label: string; message: string; context?: unknown }
  | { kind: "confirm"; yes: boolean; question: string; message: string }
  | { kind: "form"; title?: string; values: Record<string, string | number | boolean | null> }
  | { kind: "text"; text: string; photo?: string };

export interface BrainRequest {
  system: string;
  history: ChatTurn[];
  turn: Turn;
  /** The turn written out for the model. */
  prompt: string;
  channel: Channel;
  /** The session's scratch space. */
  memo: Record<string, unknown>;
  /** The person's phone time zone, for the date and for what is local to them. */
  timeZone?: string;
  signal?: AbortSignal;
}

export interface BrainReply {
  text: string;
  /** What the model looked up on the way, as the app shows it: "Weather in Pune". */
  lookups?: string[];
  /** Something to tell the person beside the screen, such as a sample that only knows its own path. */
  note?: string;
}

export interface Brain {
  readonly name: string;
  /** False for a recording: it cannot be asked to try again. */
  readonly live: boolean;
  write(req: BrainRequest): Promise<BrainReply>;
}

const CHANNEL_WORDS: Record<Channel, string> = {
  sms: "a plain text message (SMS)",
  web: "the Lazy AI app",
  whatsapp: "WhatsApp",
  telegram: "Telegram",
};

/** The turn as the model reads it. */
export function describeTurn(turn: Turn, channel: Channel, locale?: string, timeZone?: string): string {
  const lines = [turnWords(turn, `(via ${CHANNEL_WORDS[channel]})`)];
  const lang = languageName(locale);
  if (lang) lines.push(`The person reads ${lang}. Write everything in ${lang}, button labels and Field hints included.`);
  if (timeZone) lines.push(`They are in the ${zoneCity(timeZone)} time zone (${timeZone}): suggest places, money and times for there.`);
  return lines.join("\n");
}

/** "hi" is Hindi, "kn-IN" is Kannada; undefined for English or anything unreadable. */
export function languageName(locale?: string): string | undefined {
  if (!locale) return undefined;
  try {
    const base = new Intl.Locale(locale).language;
    if (base === "en") return undefined;
    return new Intl.DisplayNames(["en"], { type: "language" }).of(base) ?? undefined;
  } catch {
    return undefined;
  }
}

function turnWords(turn: Turn, via: string): string {
  switch (turn.kind) {
    case "start":
      return `A new conversation ${via}. Their first text: ${JSON.stringify(turn.text)}`;
    case "pick": {
      const ctx = turn.context === undefined ? "" : ` Context: ${JSON.stringify(turn.context)}`;
      const message = turn.message !== turn.label ? ` Message: ${JSON.stringify(turn.message)}.` : "";
      return `They replied ${turn.n}, picking ${JSON.stringify(turn.label)}.${message}${ctx}`;
    }
    case "confirm":
      return `They replied ${turn.yes ? "YES" : "NO"} to ${JSON.stringify(turn.question)}.`;
    case "form": {
      const lines = Object.entries(turn.values).map(([k, v]) => `${k} = ${v === null ? "(skipped)" : JSON.stringify(v)}`);
      return `They filled in the form${turn.title ? ` ${JSON.stringify(turn.title)}` : ""}:\n${lines.join("\n")}`;
    }
    case "text": {
      if (turn.photo === undefined) return `They texted: ${JSON.stringify(turn.text)}`;
      const said = turn.text ? `They texted: ${JSON.stringify(turn.text)}\nThey showed a photo. It reads:` : "They showed a photo with no words. It reads:";
      return `${said}\n${turn.photo}`;
    }
  }
}

// ── Nebius Token Factory ───────────────────────────────────────────────────────────────────────────────

export const NEBIUS_BASE_URL = "https://api.tokenfactory.nebius.com/v1/";
export const DEFAULT_MODEL = "deepseek-ai/DeepSeek-V4.1-Flash-1017";

export interface ChatClient {
  chat: {
    completions: {
      create(body: Record<string, unknown>, options?: { signal?: AbortSignal }): Promise<{
        choices: { message?: { content?: string | null; tool_calls?: ToolCall[] } }[];
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      }>;
    };
  };
}

interface ToolCall {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
}

/** Looked up at most this many times before the model has to answer. */
const TOOL_ROUNDS = 3;

export interface NebiusOptions {
  /** What the model may look up before it writes the screen. */
  tools?: ToolBox;
  apiKey?: string;
  model?: string;
  baseURL?: string;
  timeoutMs?: number;
  /** A reasoning model spends tokens thinking first: below about 1500 it can run out before it answers. */
  maxTokens?: number;
  /** For tests: a stand-in for the OpenAI client. */
  client?: ChatClient;
  log?: (line: string) => void;
}

export class NebiusBrain implements Brain {
  readonly name = "nebius";
  readonly live = true;
  readonly model: string;
  private readonly client: ChatClient;
  private readonly maxTokens: number;
  private readonly log?: (line: string) => void;
  private readonly tools?: ToolBox;
  /** What the model can look up, for the app to know. */
  readonly toolNames: string[];

  constructor(opts: NebiusOptions) {
    this.model = opts.model || DEFAULT_MODEL;
    this.tools = opts.tools;
    this.toolNames = (opts.tools?.definitions() ?? []).map((d) => d.function.name);
    this.maxTokens = Math.max(1500, opts.maxTokens ?? 2500);
    this.log = opts.log;
    this.client =
      opts.client ??
      (new OpenAI({
        apiKey: opts.apiKey,
        baseURL: opts.baseURL ?? NEBIUS_BASE_URL,
        timeout: opts.timeoutMs ?? 40_000,
        maxRetries: 1,
      }) as unknown as ChatClient);
  }

  async write(req: BrainRequest): Promise<BrainReply> {
    const t0 = performance.now();
    const messages: Record<string, unknown>[] = [{ role: "system", content: req.system }, ...req.history, { role: "user", content: req.prompt }];
    const lookups: string[] = [];
    const tools = this.tools?.definitions() ?? [];
    let used = { in: 0, out: 0 };
    for (let round = 0; ; round++) {
      const offer = tools.length ? { tools, tool_choice: round < TOOL_ROUNDS ? "auto" : "none" } : {};
      const res = await this.client.chat.completions.create(
        { model: this.model, temperature: 0.3, max_tokens: this.maxTokens, messages, ...offer },
        { signal: req.signal },
      );
      used = { in: used.in + (res.usage?.prompt_tokens ?? 0), out: used.out + (res.usage?.completion_tokens ?? 0) };
      const message = res.choices[0]?.message;
      const calls = round < TOOL_ROUNDS ? (message?.tool_calls ?? []) : [];
      if (!calls.length || !this.tools) {
        this.log?.(`model ${Math.round(performance.now() - t0)}ms in=${used.in || "?"} out=${used.out || "?"}${lookups.length ? ` looked up ${lookups.length}` : ""}`);
        const text = message?.content ?? "";
        return lookups.length ? { text, lookups } : { text };
      }
      messages.push({ role: "assistant", content: message?.content ?? null, tool_calls: calls });
      for (const call of calls) {
        const got = await this.tools.run(call.function.name, readArgs(call.function.arguments), req.signal, { timeZone: req.timeZone });
        if (!lookups.includes(got.label)) lookups.push(got.label);
        messages.push({ role: "tool", tool_call_id: call.id, content: got.text });
      }
    }
  }
}

function readArgs(raw: string): Record<string, unknown> {
  try {
    const v = JSON.parse(raw);
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

// ── Photos ─────────────────────────────────────────────────────────────────────────────────────────────

/** Reads photos: the screen model reads text only, so a vision model writes out what a photo shows first. */
export const PHOTO_MODEL = "google/gemma-3-27b-it";

export interface PhotoReading {
  read(image: string, signal?: AbortSignal): Promise<string>;
}

export class PhotoReader implements PhotoReading {
  private readonly client: ChatClient;
  private readonly model: string;

  constructor(opts: { apiKey?: string; model?: string; client?: ChatClient; baseURL?: string }) {
    this.model = opts.model || PHOTO_MODEL;
    this.client =
      opts.client ??
      (new OpenAI({ apiKey: opts.apiKey, baseURL: opts.baseURL ?? NEBIUS_BASE_URL, timeout: 30_000, maxRetries: 1 }) as unknown as ChatClient);
  }

  async read(image: string, signal?: AbortSignal): Promise<string> {
    const res = await this.client.chat.completions.create(
      {
        model: this.model,
        temperature: 0.1,
        max_tokens: 700,
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text:
                  "Someone showed this photo to an assistant. Write out every word, number, amount and date you can read, in the photo's own language. " +
                  "Then say in one or two lines what the photo is (a bill, a prescription, a letter, food, a plant, a screen, a place). Do not guess what you cannot read.",
              },
              { type: "image_url", image_url: { url: image } },
            ],
          },
        ],
      },
      { signal },
    );
    return (res.choices[0]?.message?.content ?? "").trim().slice(0, 2500);
  }
}
