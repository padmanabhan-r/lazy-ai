/**
 * Points your Telegram bot at this server: pnpm telegram:webhook https://your-public-address
 * Uses TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_SECRET from .env.
 */
const token = process.env.TELEGRAM_BOT_TOKEN;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
const base = (process.argv[2] ?? process.env.PUBLIC_URL ?? "").replace(/\/+$/, "");

if (!token || !secret || !base.startsWith("https://")) {
  console.error("Needs TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_SECRET in .env, and an https address: pnpm telegram:webhook https://...");
  process.exit(1);
}

const api = (method: string, body?: unknown) =>
  fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  }).then((r) => r.json());

console.log(await api("setWebhook", { url: `${base}/telegram/webhook`, secret_token: secret, allowed_updates: ["message"], drop_pending_updates: true }));
const info = (await api("getWebhookInfo")) as { result?: { url?: string; pending_update_count?: number; last_error_message?: string } };
console.log(`Webhook: ${info.result?.url}  pending: ${info.result?.pending_update_count ?? 0}${info.result?.last_error_message ? `  last error: ${info.result.last_error_message}` : ""}`);
export {};
