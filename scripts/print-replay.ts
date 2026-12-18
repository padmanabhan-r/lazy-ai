/** Prints the sample conversation as a phone would get it: each reply, the texts, and the OpenUI Lang behind them. */
import { Engine } from "../src/engine";
import { RateLimiter } from "../src/limits";
import { ReplayBrain } from "../src/replay";
import { loadTape } from "../src/tape-file";

const channel = (process.argv[2] ?? "sms") as "sms" | "whatsapp" | "telegram";
const showLang = process.argv.includes("--lang");
const tape = loadTape(process.env.REPLAY_FILE);
const engine = new Engine({ brain: new ReplayBrain(tape), limiter: new RateLimiter([{ ms: 60_000, max: 1000 }]) });

for (const text of tape.script) {
  const out = await engine.handle({ channel, from: "print", text });
  console.log(`\n> ${text}`);
  if (showLang && out.lang) console.log(`\n${out.lang.replace(/^/gm, "    ")}\n`);
  for (const m of out.messages) console.log(`${m}\n`);
}
