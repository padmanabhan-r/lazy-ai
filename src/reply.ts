/**
 * What a reply means on the screen it answers: "2", "two", "#2", "the second one", "Pizza" and a Telegram button
 * reading "2 Pizza" all press option 2; "yep" answers a yes or no question; anything else is free text for the
 * model.
 */
import type { ChoiceItem, Interaction } from "./library";
import { ORDINALS, readYesNo, simplify, wordsToNumber } from "./words";

export type Reading =
  | { kind: "pick"; choice: ChoiceItem }
  | { kind: "confirm"; yes: boolean }
  | { kind: "missing"; n: number }
  | { kind: "command"; command: Command }
  | { kind: "text"; text: string };

export type Command = "menu" | "help" | "stop" | "start";

const MENU = /^\/?(menu|restart|start over|startover|reset|home|new|main menu)$/i;
const STOP = /^\/?(stop|unsubscribe|stop all|stopall|end|quit|cancel all)$/i;
const START = /^\/?(start|unstop|resume)$/i;
const HELP = /^\/?(help|\?|info|commands)$/i;
const FILLER = new Set(["the", "option", "number", "no", "choice", "please", "pls", "plz", "pick", "choose", "press", "i", "want", "id", "like", "go", "with", "for", "me", "one", "#"]);

export function readCommand(text: string): Command | null {
  const t = text.trim().replace(/[.!]+$/, "");
  if (STOP.test(t)) return "stop";
  if (START.test(t)) return "start";
  if (MENU.test(t)) return "menu";
  if (HELP.test(t)) return "help";
  return null;
}

/** A number the reply points at, or null: digits first, then words and ordinals. */
function pointedNumber(plain: string, choices: ChoiceItem[]): number | null {
  const digits = plain.match(/^(?:#|no\.?|option|number|choice|press)?\s*(\d{1,2})\s*[).:-]?\s*(.*)$/);
  if (digits) {
    const n = Number(digits[1]);
    const rest = digits[2]!.trim();
    if (!rest || /^(st|nd|rd|th)( one)?$/.test(rest)) return n;
    // A button reads "2 Pizza"; "2 please" is still option 2. "4 people are coming" is not a pick.
    const label = choices.find((c) => c.n === n)?.label;
    if (label && simplify(label).startsWith(rest)) return n;
    if (rest.split(" ").length <= 2 && rest.split(" ").every((w) => FILLER.has(w) || w === "thanks")) return n;
    return null;
  }
  const words = plain.split(" ").filter((w) => !FILLER.has(w));
  const all = plain.split(" ");
  if (words.length === 0 && all.includes("one")) return 1; // "one", "option one"
  if (words.length === 1) {
    const w = words[0]!;
    if (w in ORDINALS) return ORDINALS[w]!;
    if (w === "last") return choices.at(-1)?.n ?? null;
    const n = wordsToNumber(w);
    if (n !== null) return n;
  }
  const spoken = wordsToNumber(words.join(" "));
  return spoken !== null && spoken > 0 && spoken < 100 ? spoken : null;
}

export function readReply(raw: string, screen: Interaction | undefined): Reading {
  const text = raw.trim();
  const command = readCommand(text);
  if (command) return { kind: "command", command };
  if (!screen) return { kind: "text", text };

  const choices = screen.choices;
  const plain = simplify(text);

  // A label typed out wins over its digits: "160" picks the choice labelled "160", not option 160.
  const exact = choices.find((c) => simplify(c.label) === plain);
  if (exact) return { kind: "pick", choice: exact };

  if (screen.confirm) {
    const yes = readYesNo(text);
    if (yes !== null) return { kind: "confirm", yes };
  }

  if (choices.length) {
    const n = pointedNumber(plain, choices);
    if (n !== null) {
      const choice = choices.find((c) => c.n === n);
      return choice ? { kind: "pick", choice } : { kind: "missing", n };
    }
    // Words from one label and no other: "pizza" for "Pizza night".
    if (plain.length >= 3) {
      const hits = choices.filter((c) => {
        const label = simplify(c.label);
        return label.includes(plain) || (plain.includes(label) && label.length >= 3);
      });
      if (hits.length === 1) return { kind: "pick", choice: hits[0]! };
    }
    // A choice labelled Yes or No answers a yes or no.
    const yes = readYesNo(text);
    if (yes !== null) {
      const match = choices.find((c) => simplify(c.label) === (yes ? "yes" : "no"));
      if (match) return { kind: "pick", choice: match };
    }
  }
  return { kind: "text", text };
}
