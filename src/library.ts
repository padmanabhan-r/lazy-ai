/**
 * Lazy AI's component library: the parts a screen is made of, described to the model in OpenUI Lang and drawn
 * here as text (the app's screen renderer reads the same tree). Each component's `component` is a small function that turns its props into lines
 * of a text, and registers anything the person can reply to (a numbered choice, a yes or no, a form).
 */
import { z } from "zod";
import { action, createLibrary, defineAction, defineComponent, defineFunction } from "@openuidev/lang-core";
import type { Style } from "./style";
import type { FieldKind } from "./form";

// ── What a screen hands to the conversation ─────────────────────────────────────────────────────────────

export interface ChoiceItem {
  n: number;
  label: string;
  /** What happens when it is picked. */
  does:
    | { kind: "assistant"; message: string; context?: unknown }
    | { kind: "start-over" }
    | { kind: "link"; url: string };
}

export interface FieldSpec {
  name: string;
  question: string;
  kind: FieldKind;
  options?: string[];
  optional?: boolean;
  /** How to answer, in the person's language; replaces the built-in English hint. */
  hint?: string;
}

export interface FormSpec {
  title?: string;
  fields: FieldSpec[];
}

export interface ConfirmSpec {
  question: string;
  yes: ChoiceItem["does"];
  no: ChoiceItem["does"];
}

export interface Interaction {
  choices: ChoiceItem[];
  confirm?: ConfirmSpec;
  form?: FormSpec;
}

// ── How a component draws itself ────────────────────────────────────────────────────────────────────────

export interface Block {
  text: string;
  /** A title sits directly on the block after it, with no blank line between. */
  tight?: boolean;
}

export interface DrawContext {
  style: Style;
  /** Draws children (elements, strings, arrays) into blocks. */
  draw(value: unknown): Block[];
  /** Draws children as single lines, for inside a card. */
  lines(value: unknown): string[];
  addChoice(label: string, does: ChoiceItem["does"]): number;
  setConfirm(confirm: ConfirmSpec): void;
  setForm(form: FormSpec): void;
  interaction: Interaction;
}

export type Draw<P> = (props: P, ctx: DrawContext) => Block[] | Block | null;

const str = (v: unknown) => (v === null || v === undefined ? "" : String(v)).trim();
const valueSchema = z.union([z.string(), z.number()]);

/** Reads an evaluated OpenUI action plan into what a pick should do. With no action, the label goes to the assistant. */
export function readAction(plan: unknown, label: string): ChoiceItem["does"] {
  const steps = (plan as { steps?: unknown[] } | undefined)?.steps;
  if (!Array.isArray(steps)) return { kind: "assistant", message: label };
  for (const step of steps as Record<string, unknown>[]) {
    if (step?.type === "custom_action" && step.name === "StartOver") return { kind: "start-over" };
    if (step?.type === "open_url" && typeof step.url === "string") return { kind: "link", url: step.url };
    if (step?.type === "continue_conversation") {
      return { kind: "assistant", message: str(step.message) || label, context: step.context };
    }
  }
  return { kind: "assistant", message: label };
}

// ── Actions ─────────────────────────────────────────────────────────────────────────────────────────────

export const StartOver = defineAction({
  name: "StartOver",
  description: "Go back to the very first menu and forget this conversation.",
  params: z.object({}),
});

// ── Components ──────────────────────────────────────────────────────────────────────────────────────────

const Sms = defineComponent({
  name: "Sms",
  description: "The root of every answer: one screen, its parts top to bottom.",
  props: z.object({ children: z.array(z.any()) }),
  component: (({ children }, ctx) => ctx.draw(children)) as Draw<{ children: unknown[] }>,
});

const Title = defineComponent({
  name: "Title",
  description: "The heading of the screen, at most 28 characters.",
  props: z.object({ text: z.string() }),
  component: (({ text }, ctx) => (str(text) ? { text: ctx.style.title(str(text)), tight: true } : null)) as Draw<{ text: string }>,
});

const Text = defineComponent({
  name: "Text",
  description: "A short paragraph of plain text. Use several Text parts for a longer answer, one idea each.",
  props: z.object({ text: valueSchema }),
  component: (({ text }, ctx) => (str(text) ? { text: ctx.style.text(str(text)) } : null)) as Draw<{ text: string }>,
});

const Fact = defineComponent({
  name: "Fact",
  description: "A labelled value on one line, such as Total: $42.10. Values can be computed with @functions.",
  props: z.object({ label: z.string(), value: valueSchema }),
  component: (({ label, value }, ctx) =>
    str(value) ? { text: `${ctx.style.text(str(label))}: ${ctx.style.strong(str(value))}` } : null) as Draw<{
    label: string;
    value: string | number;
  }>,
});

const Facts = defineComponent({
  name: "Facts",
  description: "A group of Fact lines, kept together.",
  props: z.object({ items: z.array(Fact.ref) }),
  component: (({ items }, ctx) => {
    const lines = ctx.lines(items);
    return lines.length ? { text: lines.join("\n") } : null;
  }) as Draw<{ items: unknown[] }>,
});

const List = defineComponent({
  name: "List",
  description:
    'Short items, one per line. "bullet" (default) for things, "numbered" for steps in order. Not for things to pick: use Choices for those.',
  props: z.object({ items: z.array(valueSchema), style: z.enum(["bullet", "numbered"]).optional() }),
  component: (({ items, style }, ctx) => {
    const rows = (items ?? []).map(str).filter(Boolean);
    if (!rows.length) return null;
    const mark = (i: number) => (style === "numbered" ? `${i + 1}. ` : "- ");
    return { text: rows.map((r, i) => mark(i) + ctx.style.text(r)).join("\n") };
  }) as Draw<{ items: (string | number)[]; style?: "bullet" | "numbered" }>,
});

const Card = defineComponent({
  name: "Card",
  description:
    "A box for one result (a message, a recipe, a plan, a bill): a short heading, then its parts. Children can be Text, Fact, List or Meter.",
  props: z.object({ title: z.string(), children: z.array(z.any()) }),
  component: (({ title, children }, ctx) => {
    const head = `--- ${ctx.style.strong(str(title))} ---`;
    return { text: [head, ...ctx.lines(children)].join("\n") };
  }) as Draw<{ title: string; children: unknown[] }>,
});

const Meter = defineComponent({
  name: "Meter",
  description: "Progress or a score drawn in characters, such as Score: ######---- 6/10.",
  props: z.object({ label: z.string(), value: z.number(), max: z.number() }),
  component: (({ label, value, max }, ctx) => {
    const m = Math.max(1, Number(max) || 1);
    const v = Math.min(m, Math.max(0, Number(value) || 0));
    const filled = Math.round((v / m) * 10);
    return { text: `${ctx.style.text(str(label))}: ${"#".repeat(filled)}${"-".repeat(10 - filled)} ${v}/${m}` };
  }) as Draw<{ label: string; value: number; max: number }>,
});

const Link = defineComponent({
  name: "Link",
  description: "A web address the person can open later, with a few words saying what it is.",
  props: z.object({ label: z.string(), url: z.string() }),
  component: (({ label, url }, ctx) => (str(url) ? { text: `${ctx.style.text(str(label))}: ${str(url)}` } : null)) as Draw<{
    label: string;
    url: string;
  }>,
});

const Divider = defineComponent({
  name: "Divider",
  description: "A thin line between two parts of a long screen.",
  props: z.object({}),
  component: (() => ({ text: "----------" })) as Draw<Record<string, never>>,
});

const Choice = defineComponent({
  name: "Choice",
  description:
    "One numbered option, drawn as a big button. The person taps it, or types its number or its words. With no action, its label is sent back to you. @ToAssistant(message, context) sends a message of your own; @StartOver() goes back to the first menu.",
  props: z.object({ label: z.string(), action: action().optional() }),
  component: (() => null) as Draw<unknown>,
});

/** The words under a list of choices: "Reply 1, 2 or 3". */
export function replyHint(numbers: number[], confirm: boolean): string {
  const nums = numbers.map(String);
  const list = nums.length <= 1 ? nums.join("") : `${nums.slice(0, -1).join(", ")} or ${nums.at(-1)}`;
  if (confirm && nums.length) return `Reply YES, NO, ${list}`;
  if (confirm) return "Reply YES or NO";
  return `Reply ${list}`;
}

const Choices = defineComponent({
  name: "Choices",
  description:
    "The numbered options the person can tap: two to six, labels of at most 28 characters. Usually last on the screen. Leave out prompt unless the default hint would be wrong.",
  props: z.object({ options: z.array(Choice.ref), prompt: z.string().optional() }),
  component: (({ options, prompt }, ctx) => {
    const rows: string[] = [];
    const numbers: number[] = [];
    for (const opt of options ?? []) {
      const p = (opt as { props?: { label?: unknown; action?: unknown } } | null)?.props;
      const label = str(p?.label);
      if (!label) continue;
      const n = ctx.addChoice(label, readAction(p?.action, label));
      numbers.push(n);
      rows.push(`${n}) ${ctx.style.text(label)}`);
    }
    if (!rows.length) return null;
    rows.push(ctx.style.text(str(prompt) || replyHint(numbers, false)));
    return { text: rows.join("\n") };
  }) as Draw<{ options: unknown[]; prompt?: string }>,
});

const Confirm = defineComponent({
  name: "Confirm",
  description:
    "A yes or no question, drawn as two big buttons. The optional actions say what each answer does; with none, the answer is sent back to you.",
  props: z.object({ question: z.string(), yes: action().optional(), no: action().optional() }),
  component: (({ question, yes, no }, ctx) => {
    const q = str(question);
    if (!q) return null;
    ctx.setConfirm({ question: q, yes: readAction(yes, `Yes: ${q}`), no: readAction(no, `No: ${q}`) });
    return { text: `${ctx.style.text(q)}\n${replyHint([], true)}` };
  }) as Draw<{ question: string; yes?: unknown; no?: unknown }>,
});

export const FIELD_KINDS = ["text", "number", "money", "percent", "yesno", "pick", "date", "time"] as const;

const Field = defineComponent({
  name: "Field",
  description:
    'One question of a Form. name is a short key for the answer. kind: "text", "number", "money", "percent", "yesno", "pick" (give options), "date" or "time". optional fields can be skipped. hint is a few words on how to answer, in the person\'s language, e.g. "जैसे 1200"; leave it out in English.',
  props: z.object({
    name: z.string(),
    question: z.string(),
    kind: z.enum(FIELD_KINDS).optional(),
    options: z.array(z.string()).optional(),
    optional: z.boolean().optional(),
    hint: z.string().optional(),
  }),
  component: (() => null) as Draw<unknown>,
});

const Form = defineComponent({
  name: "Form",
  description:
    "Collects two or more details, asked one question at a time, checked as they come in; you receive every answer at once when the last one is in. Put it last. Never also ask the same questions in Text.",
  props: z.object({ fields: z.array(Field.ref), title: z.string().optional() }),
  component: (({ fields, title }, ctx) => {
    const specs: FieldSpec[] = [];
    for (const f of fields ?? []) {
      const p = (f as { props?: Record<string, unknown> } | null)?.props;
      if (!p || !str(p.name) || !str(p.question)) continue;
      const kind = (FIELD_KINDS as readonly string[]).includes(String(p.kind)) ? (p.kind as FieldKind) : "text";
      const options = Array.isArray(p.options) ? p.options.map(str).filter(Boolean) : undefined;
      specs.push({
        name: str(p.name),
        question: str(p.question),
        kind: kind === "pick" && !options?.length ? "text" : kind,
        options,
        optional: p.optional === true,
        hint: str(p.hint) || undefined,
      });
    }
    if (!specs.length) return null;
    ctx.setForm({ title: str(title) || undefined, fields: specs });
    // The engine asks the first question; the form itself draws nothing.
    return null;
  }) as Draw<{ fields: unknown[]; title?: string }>,
});

// ── Functions: sums are done by the renderer, so money adds up. OpenUI Lang already has + - * / and
// @Sum, @Round, @Ceil; these two add percentages and money formatting. ──────────────────────────────────

const num = z.number();
const round = (n: number, places = 2) => Math.round(n * 10 ** places) / 10 ** places;

const functions = [
  defineFunction({
    name: "Percent",
    description: "pct percent of amount, e.g. @Percent(80, 15) is 12",
    params: z.object({ amount: num, pct: num }),
    returns: num,
    fn: ({ amount, pct }) => (amount * pct) / 100,
  }),
  defineFunction({
    name: "Money",
    description: 'An amount written as money with two decimals, e.g. @Money(12.5) is "$12.50"; symbol defaults to "$". With "Rs " or "₹" it groups the Indian way: @Money(110000, "Rs ") is "Rs 1,10,000.00"',
    params: z.object({ amount: num, symbol: z.string().optional() }),
    returns: z.string(),
    fn: ({ amount, symbol }) => {
      if (!Number.isFinite(amount)) return "?";
      const s = symbol ?? "$";
      const sign = amount < 0 ? "-" : "";
      const indian = /^(rs\.?|₹|inr)$/i.test(s.trim());
      const body = Math.abs(round(amount, 2)).toLocaleString(indian ? "en-IN" : "en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      return `${sign}${s}${body}`;
    },
  }),
];

export const library = createLibrary<Draw<any>, typeof StartOver>({
  root: "Sms",
  components: [Sms, Title, Text, Fact, Facts, List, Card, Meter, Link, Divider, Choices, Choice, Confirm, Form, Field],
  functions,
  actions: [StartOver],
});

export const ROOT = "Sms";
