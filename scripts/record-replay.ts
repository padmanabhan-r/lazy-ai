/**
 * Records a new sample from the live model: plays the watch script (or the replies given on the command line)
 * through the real engine with Nebius, and saves every screen the model wrote as a tape the replay can play.
 *
 *   pnpm record                      the sample's own script
 *   pnpm record hi 1 80 3 15         your own replies
 *
 * Costs a few model calls (about a cent). Writes recordings/tape-<time>.json; set REPLAY_FILE to play it.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { DEFAULT_MODEL, NebiusBrain, type Brain, type BrainReply, type BrainRequest } from "../src/brain";
import { Engine } from "../src/engine";
import { RateLimiter } from "../src/limits";
import { render } from "../src/render";
import { SAMPLE_TAPE, type Tape } from "../src/tape";

if (!process.env.NEBIUS_API_KEY) {
  console.error("Set NEBIUS_API_KEY in .env first.");
  process.exit(1);
}

const script = process.argv.slice(2).length ? process.argv.slice(2) : SAMPLE_TAPE.script;
const nebius = new NebiusBrain({ apiKey: process.env.NEBIUS_API_KEY, model: process.env.BRICK_MODEL || DEFAULT_MODEL });

const tape: Tape = { name: `Recorded ${new Date().toISOString()}`, start: "s1", screens: {}, script };
let count = 0;
let at: string | undefined;

/** Wraps the model and writes down each screen, joined to the one before by the reply that led to it. */
const recorder: Brain = {
  name: "recorder",
  live: true,
  async write(req: BrainRequest): Promise<BrainReply> {
    const reply = await nebius.write(req);
    const r = render(reply.text, "sms");
    if (!r.drawn) return reply; // The engine will ask again; only drawn screens are kept.
    const id = `s${++count}`;
    tape.screens[id] = { lang: r.source, on: {} };
    const t = req.turn;
    const key = t.kind === "start" ? null : t.kind === "pick" ? String(t.n) : t.kind === "confirm" ? (t.yes ? "yes" : "no") : t.kind === "form" ? "form" : "text";
    if (t.kind === "start") {
      if (count === 1) tape.start = id;
      else tape.screens[at!]!.on!["~^(menu|restart|start over|home)$"] = id;
    } else if (at && key) tape.screens[at]!.on![key] = id;
    at = id;
    console.log(`> ${t.kind === "text" || t.kind === "start" ? t.text : key}  ->  ${id}${r.valid ? "" : "  (with problems: " + r.errors.join("; ") + ")"}`);
    return reply;
  },
};

const engine = new Engine({ brain: recorder, limiter: new RateLimiter([{ ms: 60_000, max: 1000 }]) });
for (const text of script) {
  const out = await engine.handle({ channel: "sms", from: "recorder", text });
  if (out.source === "form") console.log(`> ${text}  (form)`);
  if (out.source === "error") console.log(`> ${text}  failed: ${out.messages.join(" ")}`);
}

mkdirSync("recordings", { recursive: true });
const file = `recordings/tape-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
writeFileSync(file, JSON.stringify(tape, null, 2));
console.log(`\nSaved ${count} screens to ${file}. Play it with REPLAY_FILE=${file} pnpm start`);
