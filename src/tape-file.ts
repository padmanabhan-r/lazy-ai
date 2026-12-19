/** Loads a tape saved by `pnpm record`, or the built-in sample. */
import { existsSync, readFileSync } from "node:fs";
import { SAMPLE_TAPE, type Tape } from "./tape";

/** The sample recorded from the live model, played when no other tape is named. */
export const RECORDED_SAMPLE = "tapes/sample.json";

export function loadTape(path?: string, recorded = RECORDED_SAMPLE): Tape {
  if (!path) {
    if (!existsSync(recorded)) return SAMPLE_TAPE;
    path = recorded;
  }
  const tape = JSON.parse(readFileSync(path, "utf8")) as Tape;
  if (!tape.start || !tape.screens?.[tape.start] || !Array.isArray(tape.script)) throw new Error(`${path} is not a Lazy AI tape`);
  return tape;
}
