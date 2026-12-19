/**
 * Twilio, for plain texts and WhatsApp: both arrive as the same form POST, WhatsApp with "whatsapp:" in front of
 * the numbers. The reply goes back as TwiML <Message> elements, one per text.
 *
 * Twilio waits about 15 seconds for a reply. When the model takes longer and the account keys are set, the
 * webhook answers empty and the texts follow through Twilio's Messages API as soon as they are ready.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { Engine, Outbound } from "../engine";
import { num } from "../env";
import { tag } from "../privacy";

export interface TwilioOptions {
  accountSid?: string;
  authToken?: string;
  /** The public https address Twilio posts to, without a trailing slash; needed to check signatures. */
  publicUrl?: string;
  /** Check X-Twilio-Signature. On whenever an auth token is set, unless turned off for local testing. */
  validate: boolean;
  /** How long to hold the webhook open for an answer before sending it separately. */
  replyWithinMs: number;
  /** For tests: a stand-in for fetch. */
  fetch?: typeof fetch;
  log?: (line: string) => void;
}

export function twilioOptions(env: NodeJS.ProcessEnv = process.env): TwilioOptions {
  return {
    accountSid: env.TWILIO_ACCOUNT_SID || undefined,
    authToken: env.TWILIO_AUTH_TOKEN || undefined,
    publicUrl: env.PUBLIC_URL?.replace(/\/+$/, "") || undefined,
    validate: !!env.TWILIO_AUTH_TOKEN && env.TWILIO_SKIP_SIGNATURE !== "1",
    replyWithinMs: num(env.TWILIO_REPLY_WITHIN_MS, 11_000),
  };
}

const escapeXml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

/** TwiML with one <Message> per text, or an empty response. */
export function twiml(messages: string[]): string {
  const body = messages.map((m) => `<Message>${escapeXml(m)}</Message>`).join("");
  return `<?xml version="1.0" encoding="UTF-8"?><Response>${body}</Response>`;
}

/** Twilio's request signature: HMAC-SHA1 over the full URL and the sorted form fields, base64. */
export function twilioSignature(authToken: string, url: string, params: Record<string, string>): string {
  const data = Object.keys(params)
    .sort()
    .reduce((acc, key) => acc + key + (params[key] ?? ""), url);
  return createHmac("sha1", authToken).update(Buffer.from(data, "utf-8")).digest("base64");
}

export function signatureMatches(expected: string, given: string | undefined): boolean {
  if (!given) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Sends texts through Twilio's Messages API, in order. */
export async function sendTwilio(opts: TwilioOptions, from: string, to: string, messages: string[]): Promise<void> {
  if (!opts.accountSid || !opts.authToken) throw new Error("TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN are needed to send");
  const doFetch = opts.fetch ?? fetch;
  const url = `https://api.twilio.com/2010-04-01/Accounts/${opts.accountSid}/Messages.json`;
  const auth = Buffer.from(`${opts.accountSid}:${opts.authToken}`).toString("base64");
  for (const body of messages) {
    const res = await doFetch(url, {
      method: "POST",
      headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ From: from, To: to, Body: body }).toString(),
    });
    if (!res.ok) throw new Error(`Twilio said ${res.status}: ${(await res.text()).slice(0, 200)}`);
  }
}

const sleep = (ms: number) => new Promise<null>((r) => setTimeout(() => r(null), ms));

export function registerTwilio(app: FastifyInstance, engine: Engine, opts: TwilioOptions): void {
  const log = opts.log ?? (() => {});
  const canSendLater = !!opts.accountSid && !!opts.authToken;

  const handler = async (req: FastifyRequest, reply: FastifyReply) => {
    const params = (req.body ?? {}) as Record<string, string>;
    if (opts.validate) {
      const url = `${opts.publicUrl ?? `${req.protocol}://${req.host}`}${req.url}`;
      const expected = twilioSignature(opts.authToken!, url, params);
      if (!signatureMatches(expected, req.headers["x-twilio-signature"] as string | undefined)) {
        log("twilio: signature did not match; check PUBLIC_URL");
        return reply.code(403).send("Signature did not match");
      }
    }
    const from = String(params.From ?? "");
    const to = String(params.To ?? "");
    if (!from) return reply.code(400).send("No sender");
    const channel = from.startsWith("whatsapp:") ? "whatsapp" : "sms";
    const text = String(params.Body ?? "");

    const work = engine.handle({ channel, from, text });
    const answer: Outbound | null = canSendLater ? await Promise.race([work, sleep(opts.replyWithinMs)]) : await work;
    reply.type("text/xml");
    if (answer) return reply.send(twiml(answer.messages));

    // Too slow for the webhook: answer empty now, send the texts when they are ready.
    work
      .then((out) => sendTwilio(opts, to, from, out.messages))
      .catch((e) => log(`twilio: could not send to ${tag(from)}: ${String(e).slice(0, 160)}`));
    return reply.send(twiml([]));
  };

  app.post("/twilio", handler);
  app.post("/twilio/sms", handler);
  app.post("/twilio/whatsapp", handler);
}
