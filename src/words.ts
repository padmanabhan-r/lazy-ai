/** Reading the numbers and yeses people actually text: "4", "four", "twenty five", "the second one", "yep". */

const UNITS: Record<string, number> = {
  zero: 0, none: 0, nil: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18,
  nineteen: 19, dozen: 12,
};
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
export const ORDINALS: Record<string, number> = {
  first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10,
  "1st": 1, "2nd": 2, "3rd": 3, "4th": 4, "5th": 5, "6th": 6, "7th": 7, "8th": 8, "9th": 9,
};

/** "twenty five" → 25, "a dozen" → 12, "two hundred" → 200. Null when the words are not a number. */
export function wordsToNumber(text: string): number | null {
  const tokens = text.toLowerCase().replace(/-/g, " ").split(/\s+/).filter((t) => t && !["and", "a", "an"].includes(t));
  if (!tokens.length) return null;
  let total = 0;
  let current = 0;
  let seen = false;
  for (const t of tokens) {
    if (t in UNITS) {
      current += UNITS[t]!;
      seen = true;
    } else if (t in TENS) {
      current += TENS[t]!;
      seen = true;
    } else if (t === "hundred") {
      current = (current || 1) * 100;
      seen = true;
    } else if (t === "thousand") {
      total += (current || 1) * 1000;
      current = 0;
      seen = true;
    } else return null;
  }
  if (!seen) return null;
  return total + current;
}

/**
 * The first number in a reply, written in digits or words: "$186.40" → 186.4, "1,200" → 1200, "2k" → 2000,
 * "four people" → 4. Null when there is none.
 */
export function readNumber(text: string): number | null {
  const t = text.toLowerCase().replace(/(\d),(\d{3})/g, "$1$2");
  const m = t.match(/-?\d+(?:\.\d+)?\s*k?\b/) ?? t.match(/-?\.\d+/);
  if (m) {
    const raw = m[0].replace(/\s/g, "");
    const k = raw.endsWith("k");
    const n = Number(k ? raw.slice(0, -1) : raw);
    if (Number.isFinite(n)) return k ? n * 1000 : n;
  }
  const words = t.replace(/[^a-z\s-]/g, " ").trim().split(/\s+/);
  // Try the longest run of number words from the start: "four people" → "four".
  for (let end = words.length; end > 0; end--) {
    const n = wordsToNumber(words.slice(0, end).join(" "));
    if (n !== null) return n;
  }
  return null;
}

const YES = new Set([
  "y", "yes", "yeah", "yea", "yep", "yup", "ya", "sure", "ok", "okay", "k", "kk", "confirm", "confirmed", "correct",
  "right", "go", "do it", "go ahead", "please", "yes please", "absolutely", "definitely", "affirmative", "true", "si", "haan", "ha",
]);
const NO = new Set([
  "n", "no", "nope", "nah", "no thanks", "no thank you", "cancel", "dont", "don't", "do not", "negative", "false", "not now", "nahi", "na",
]);

/** "yep" → true, "nah" → false, anything else → null. */
export function readYesNo(text: string): boolean | null {
  const t = text.toLowerCase().replace(/[!.?,👍👎]/gu, "").replace(/\s+/g, " ").trim();
  if (YES.has(t)) return true;
  if (NO.has(t)) return false;
  if (/^(yes|yeah|yep|sure|ok|okay)\b/.test(t)) return true;
  if (/^(no|nope|nah)\b/.test(t)) return false;
  return null;
}

/** Lowercase, plain words only: for comparing a reply with a label. */
export function simplify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9%$.\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
