/**
 * Telegram: no carrier and no registration, so anyone can try Lazy AI from any country. Choices become reply
 * buttons under the message; tapping "2 Pizza" sends that text back, which reads as option 2.
 */
import type { FastifyInstance } from "fastify";
import { timingSafeEqual } from "node:crypto";
import type { Engine } from "../engine";
import { tag } from "../privacy";

export interface TelegramOptions {
  token: string;
  /** Sent by Telegram in X-Telegram-Bot-Api-Secret-Token when the webhook was set with secret_token. */
  secret?: string;
  fetch?: typeof fetch;
  log?: (line: string) => void;
  /** For tests: receives each answer's work so it can be awaited. */
  track?: (work: Promise<void>) => void;
}

export interface TelegramMessage {
  chat_id: number | string;
  text: string;
  parse_mode?: "HTML";
  reply_markup?: unknown;
}

export function keyboard(buttons: string[]): unknown {
  if (!buttons.length) return { remove_keyboard: true };
  const rows: { text: string }[][] = [];
  for (const b of buttons) {
    const short = b.length <= 4; // YES, NO
    const last = rows.at(-1);
    if (short && last && last.length === 1 && last[0]!.text.length <= 4) last.push({ text: b });
    else rows.push([{ text: b }]);
  }
  return { keyboard: rows, resize_keyboard: true, one_time_keyboard: true, input_field_placeholder: "Reply with a number, or type" };
}

/** The sendMessage calls for one answer: buttons ride on the last text. */
export function telegramMessages(chatId: number | string, messages: string[], buttons: string[]): TelegramMessage[] {
  return messages.map((text, i) => ({
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    ...(i === messages.length - 1 ? { reply_markup: keyboard(buttons) } : {}),
  }));
}

export async function callTelegram(opts: TelegramOptions, method: string, body: unknown): Promise<Response> {
  const doFetch = opts.fetch ?? fetch;
  return doFetch(`https://api.telegram.org/bot${opts.token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const unHtml = (s: string) => s.replace(/<\/?b>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

function secretMatches(expected: string, given: unknown): boolean {
  if (typeof given !== "string") return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function registerTelegram(app: FastifyInstance, engine: Engine, opts: TelegramOptions): void {
  const log = opts.log ?? (() => {});

  app.post("/telegram/webhook", async (req, reply) => {
    if (opts.secret && !secretMatches(opts.secret, req.headers["x-telegram-bot-api-secret-token"])) {
      return reply.code(403).send({ ok: false });
    }
    const update = (req.body ?? {}) as { message?: { chat?: { id?: number }; from?: { language_code?: string }; text?: string } };
    const msg = update.message;
    const chatId = msg?.chat?.id;
    // Answer Telegram at once; the reply goes out as its own call when it is ready.
    reply.send({ ok: true });
    if (chatId === undefined) return;
    const from = `telegram:${chatId}`;
    const text = msg?.text ?? "";

    const work = (async () => {
      try {
        await callTelegram(opts, "sendChatAction", { chat_id: chatId, action: "typing" }).catch(() => undefined);
        const locale = msg?.from?.language_code || undefined;
        const out = await engine.handle({ channel: "telegram", from, text, locale });
        for (const m of telegramMessages(chatId, out.messages, out.buttons)) {
          const res = await callTelegram(opts, "sendMessage", m);
          // If the markup was refused, send the same words plainly rather than nothing.
          if (!res.ok) await callTelegram(opts, "sendMessage", { ...m, parse_mode: undefined, text: unHtml(m.text) });
        }
      } catch (e) {
        log(`telegram: could not answer ${tag(from)}: ${String(e).slice(0, 160)}`);
      }
    })();
    opts.track?.(work);
  });
}
