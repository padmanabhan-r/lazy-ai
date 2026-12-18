/**
 * How text behaves on a real phone line: which characters fit the GSM alphabet, how many segments a message
 * costs, and how a long reply is cut into texts that each make sense on their own.
 */

/** The GSM 03.38 basic alphabet. Each of these costs one septet. */
const GSM_BASIC =
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà";
/** The extension table: each costs two septets (an escape, then the character). */
const GSM_EXTENDED = "^{}\\[~]|€\f";

const basic = new Set(GSM_BASIC);
const extended = new Set(GSM_EXTENDED);

export type Encoding = "GSM-7" | "UCS-2";

export interface SegmentInfo {
  encoding: Encoding;
  /** Septets for GSM-7, UTF-16 code units for UCS-2. */
  units: number;
  segments: number;
}

export function isGsm(text: string): boolean {
  for (const ch of text) if (!basic.has(ch) && !extended.has(ch)) return false;
  return true;
}

function septets(text: string): number {
  let n = 0;
  for (const ch of text) n += extended.has(ch) ? 2 : 1;
  return n;
}

/** What one text costs: 160 GSM characters fit in one segment, 153 per segment once it is split; 70 and 67 for Unicode. */
export function segmentInfo(text: string): SegmentInfo {
  if (isGsm(text)) {
    const units = septets(text);
    return { encoding: "GSM-7", units, segments: units === 0 ? 0 : units <= 160 ? 1 : Math.ceil(units / 153) };
  }
  const units = text.length;
  return { encoding: "UCS-2", units, segments: units <= 70 ? 1 : Math.ceil(units / 67) };
}

const REPLACEMENTS: [RegExp, string][] = [
  [/[\u2018\u2019\u201A\u201B\u2032`]/g, "'"],
  [/[\u201C\u201D\u201E\u201F\u2033]/g, '"'],
  [/[\u2010-\u2015\u2212]/g, "-"],
  [/\u2026/g, "..."],
  [/[\u2022\u00B7\u25AA\u25CF\u2023]/g, "-"],
  [/\u00D7/g, "x"],
  [/\u00F7/g, "/"],
  [/\u20B9\s?/g, "Rs "],
  [/[\u00A0\u2000-\u200A\u202F\u205F\u3000\t]/g, " "],
  [/[\u200B-\u200D\u2060\uFE0E\uFE0F]/g, ""],
  [/\p{Extended_Pictographic}/gu, ""],
];

/**
 * Swaps the typographic characters a model likes (curly quotes, long dashes, emoji) for plain ones, so a
 * message stays in the GSM alphabet and costs a third as much. Real letters in other scripts are kept: a reply in
 * Hindi stays in Hindi.
 */
export function plainText(text: string): string {
  let out = text;
  for (const [re, to] of REPLACEMENTS) out = out.replace(re, to);
  return out
    .split("\n")
    .map((l) => l.replace(/ {2,}/g, " ").trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Room left in one message for a part marker such as "(2/3) ". */
const MARKER_ROOM = 7;

/**
 * Cuts a reply into texts that each fit `fits`. Cuts fall between paragraphs first, then lines, then words, so a
 * list of choices stays in one piece. Each part is numbered "(1/2)" when there is more than one, because texts
 * can arrive out of order.
 */
export function splitMessage(text: string, fits: (s: string, reserve: number) => boolean): string[] {
  const whole = text.trim();
  if (!whole) return [];
  if (fits(whole, 0)) return [whole];

  const room = (s: string) => fits(s, MARKER_ROOM);
  const parts: string[] = [];
  let current = "";

  const pushPiece = (piece: string, joiner: string) => {
    const candidate = current ? current + joiner + piece : piece;
    if (room(candidate)) {
      current = candidate;
      return true;
    }
    if (current) parts.push(current);
    current = "";
    if (room(piece)) {
      current = piece;
      return true;
    }
    return false;
  };

  for (const block of whole.split(/\n\n+/)) {
    if (pushPiece(block, "\n\n")) continue;
    for (const line of block.split("\n")) {
      if (pushPiece(line, "\n")) continue;
      for (const word of line.split(" ")) {
        if (pushPiece(word, " ")) continue;
        // A single word longer than a whole text: cut it by characters.
        let rest = word;
        while (rest) {
          let n = rest.length;
          while (n > 1 && !room(rest.slice(0, n))) n--;
          if (current) parts.push(current);
          current = rest.slice(0, n);
          rest = rest.slice(n);
        }
      }
    }
  }
  if (current) parts.push(current);
  return parts.length === 1 ? parts : parts.map((p, i) => `(${i + 1}/${parts.length}) ${p}`);
}

/** A fit test for SMS: at most `maxSegments` segments per text. */
export function smsFits(maxSegments: number) {
  return (s: string, reserve: number) => {
    const info = segmentInfo(s);
    const perSegment = info.encoding === "GSM-7" ? 153 : 67;
    const single = info.encoding === "GSM-7" ? 160 : 70;
    const limit = maxSegments === 1 ? single : perSegment * maxSegments;
    return info.units + reserve <= limit;
  };
}

/** A fit test for apps that count plain characters (WhatsApp, Telegram). */
export function charFits(maxChars: number) {
  return (s: string, reserve: number) => [...s].length + reserve <= maxChars;
}
