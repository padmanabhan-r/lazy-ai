/**
 * A Form on a phone with no screen: one question per text, each answer checked before the next question, and
 * every answer sent to the model at once when the last is in. No model call is spent on the questions.
 */
import type { FormSpec, FieldSpec } from "./library";
import type { Style } from "./style";
import { readNumber, readYesNo, simplify } from "./words";

export type FieldKind = "text" | "number" | "money" | "percent" | "yesno" | "pick" | "date" | "time";

export interface FormState {
  spec: FormSpec;
  index: number;
  values: Record<string, string | number | boolean | null>;
}

export type Answer = { ok: true; value: string | number | boolean | null } | { ok: false; problem: string };

export function startForm(spec: FormSpec): FormState {
  return { spec, index: 0, values: {} };
}

export function currentField(form: FormState): FieldSpec | undefined {
  return form.spec.fields[form.index];
}

/** Checks one answer against its field. */
export function readAnswer(field: FieldSpec, raw: string): Answer {
  const text = raw.trim();
  if (!text) return { ok: false, problem: "That came through empty." };
  if (field.optional && /^(skip|pass|-|none|n\/a|na)$/i.test(text)) return { ok: true, value: null };

  switch (field.kind) {
    case "number": {
      const n = readNumber(text);
      if (n === null) return { ok: false, problem: "I need a number for that." };
      return { ok: true, value: n };
    }
    case "money": {
      const n = readNumber(text);
      if (n === null || n < 0) return { ok: false, problem: "I need an amount for that, like 24.50." };
      return { ok: true, value: Math.round(n * 100) / 100 };
    }
    case "percent": {
      if (/^(no|none|no tip|nothing|zero)$/i.test(text)) return { ok: true, value: 0 };
      const n = readNumber(text);
      if (n === null || n < 0 || n > 100) return { ok: false, problem: "I need a percent from 0 to 100." };
      return { ok: true, value: n };
    }
    case "yesno": {
      const yes = readYesNo(text);
      if (yes === null) return { ok: false, problem: "Just YES or NO for this one." };
      return { ok: true, value: yes };
    }
    case "pick": {
      const options = field.options ?? [];
      const plain = simplify(text);
      const exact = options.findIndex((o) => simplify(o) === plain);
      if (exact >= 0) return { ok: true, value: options[exact]! };
      const n = /^\d{1,2}\b/.test(plain) ? Number(plain.match(/^\d{1,2}/)![0]) : readNumber(plain);
      if (n !== null && n >= 1 && n <= options.length && Number.isInteger(n)) return { ok: true, value: options[n - 1]! };
      const partial = options.filter((o) => plain.length >= 3 && simplify(o).includes(plain));
      if (partial.length === 1) return { ok: true, value: partial[0]! };
      return { ok: false, problem: `Pick one of the ${options.length}.` };
    }
    default:
      return { ok: true, value: text.slice(0, 300) };
  }
}

const HINTS: Partial<Record<FieldKind, string>> = {
  number: "A number",
  money: "An amount, like 24.50",
  percent: "A percent, like 15",
  yesno: "Reply YES or NO",
  date: "A day, like Fri 20 Dec",
  time: "A time, like 7:30pm",
};

/** The text that asks the current question: "(1/3) How much was the bill?" and how to answer. */
export function askField(form: FormState, style: Style): string {
  const field = currentField(form);
  if (!field) return "";
  const total = form.spec.fields.length;
  const lines = [style.text(total > 1 ? `(${form.index + 1}/${total}) ${field.question}` : field.question)];
  if (field.kind === "pick" && field.options) {
    field.options.forEach((o, i) => lines.push(`${i + 1}) ${style.text(o)}`));
  }
  const hint = field.hint ?? (field.kind === "pick" ? "Reply with a number" : HINTS[field.kind]);
  // The app draws Skip and Back as buttons; only a typed channel needs the words.
  const typed = style.channel !== "web";
  const extras = [hint, typed && field.optional ? "SKIP to leave it out" : "", typed && form.index > 0 ? "BACK to change the last answer" : ""].filter(Boolean);
  if (extras.length) lines.push(style.text(extras.join(". ")));
  return lines.join("\n");
}

export type FormStep =
  | { done: false; reply: string }
  | { done: true; values: FormState["values"] };

/** Takes one reply into the form: the next question, the same question again with what was wrong, or done. */
export function stepForm(form: FormState, raw: string, style: Style): FormStep {
  if (/^back$/i.test(raw.trim())) {
    if (form.index > 0) {
      form.index--;
      delete form.values[form.spec.fields[form.index]!.name];
    }
    return { done: false, reply: askField(form, style) };
  }
  const field = currentField(form);
  if (!field) return { done: true, values: form.values };
  const answer = readAnswer(field, raw);
  if (!answer.ok) return { done: false, reply: `${style.text(answer.problem)}\n${askField(form, style)}` };
  form.values[field.name] = answer.value;
  form.index++;
  if (form.index >= form.spec.fields.length) return { done: true, values: form.values };
  return { done: false, reply: askField(form, style) };
}

/** Quick-reply buttons for the current question, for channels that show them. */
export function fieldButtons(form: FormState): string[] {
  const field = currentField(form);
  if (!field) return [];
  if (field.kind === "pick") return (field.options ?? []).map((o, i) => `${i + 1} ${o}`);
  if (field.kind === "yesno") return ["YES", "NO"];
  return [];
}
