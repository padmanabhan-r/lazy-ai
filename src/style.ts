/**
 * Each channel shows the same screen a little differently: capitals on a plain text, bold on WhatsApp and
 * Telegram, and a different length limit for each.
 */
import { num } from "./env";
import { charFits, plainText, smsFits } from "./sms";

export type Channel = "sms" | "whatsapp" | "telegram" | "web";

export interface Style {
  channel: Channel;
  /** Text the person did not write as markup: escaped where the channel has markup. */
  text(s: string): string;
  title(s: string): string;
  strong(s: string): string;
  /** Final pass over the whole message, such as keeping it in the GSM alphabet. */
  finish(s: string): string;
  fits(s: string, reserve: number): boolean;
}

const same = (s: string) => s;
const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** WhatsApp marks bold with asterisks; a title that already has them would break. */
const waBold = (s: string) => `*${s.replace(/\*/g, "")}*`;

/** At most three segments a text (459 plain characters): long enough for a screen, cheap enough to send. */
const SMS_SEGMENTS = num(process.env.SMS_MAX_SEGMENTS, 3);

export const STYLES: Record<Channel, Style> = {
  sms: {
    channel: "sms",
    text: same,
    title: (s) => s.toUpperCase(),
    strong: same,
    finish: plainText,
    fits: smsFits(SMS_SEGMENTS),
  },
  web: {
    channel: "web",
    text: same,
    title: (s) => s.toUpperCase(),
    strong: same,
    finish: plainText,
    fits: smsFits(SMS_SEGMENTS),
  },
  whatsapp: {
    channel: "whatsapp",
    text: same,
    title: waBold,
    strong: waBold,
    finish: (s) => s.trim(),
    fits: charFits(1500),
  },
  telegram: {
    channel: "telegram",
    text: escapeHtml,
    title: (s) => `<b>${escapeHtml(s)}</b>`,
    strong: (s) => `<b>${escapeHtml(s)}</b>`,
    finish: (s) => s.trim(),
    fits: charFits(4000),
  },
};

export function styleFor(channel: Channel): Style {
  return STYLES[channel];
}
