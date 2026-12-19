/** The web server: the phone page, its API, and the webhooks for each channel, all on one engine. */
import Fastify, { type FastifyInstance } from "fastify";
import formbody from "@fastify/formbody";
import fastifyStatic from "@fastify/static";
import { fileURLToPath } from "node:url";
import type { Engine } from "./engine";
import { registerTwilio, type TwilioOptions } from "./channels/twilio";
import { registerTelegram, type TelegramOptions } from "./channels/telegram";
import { registerWeb, type Reach } from "./channels/web";

export interface AppOptions {
  /** Answers texts from phones: the live engine when there is a model key, the sample otherwise. */
  phones: Engine;
  sample: Engine;
  live?: Engine;
  twilio?: TwilioOptions;
  telegram?: TelegramOptions;
  reach?: Reach;
  /** Serve the phone page from public/. Off in tests. */
  page?: boolean;
  trustProxy?: boolean;
}

export async function buildApp(opts: AppOptions): Promise<FastifyInstance> {
  // Trust exactly one proxy hop (the host's load balancer), so a client cannot forge its address.
  const app = Fastify({ logger: false, trustProxy: opts.trustProxy ? (_address: string, hop: number) => hop < 1 : false, bodyLimit: 64 * 1024 });
  await app.register(formbody);

  app.get("/health", async () => ({
    ok: true,
    brain: opts.phones.brain.name,
    sessions: opts.phones.sessions.size,
    channels: { sms: !!opts.twilio, whatsapp: !!opts.twilio, telegram: !!opts.telegram, web: true },
  }));

  if (opts.twilio) registerTwilio(app, opts.phones, opts.twilio);
  if (opts.telegram) registerTelegram(app, opts.phones, opts.telegram);
  registerWeb(app, { sample: opts.sample, live: opts.live, reach: opts.reach ?? {} });

  if (opts.page !== false) {
    await app.register(fastifyStatic, {
      root: fileURLToPath(new URL("../public", import.meta.url)),
      setHeaders(reply, path) {
        // The app shell always revalidates, so a fix reaches installed phones on the next open.
        if (!/[\\/]app[\\/]/.test(path)) return;
        reply.header("Cache-Control", "no-cache");
        if (path.endsWith("sw.js")) reply.header("Service-Worker-Allowed", "/app/");
        if (path.endsWith(".webmanifest")) reply.header("Content-Type", "application/manifest+json");
      },
    });
    // The installed app lives under /app/, the service worker's scope; the bare path joins it there.
    app.get("/app", (_req, reply) => reply.redirect("/app/", 301));
  }
  return app;
}
