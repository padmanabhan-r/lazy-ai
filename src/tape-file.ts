/** Loads a tape saved by `pnpm record`, or the built-in sample. */
import { readFileSync } from "node:fs";
import { SAMPLE_TAPE, type Tape } from "./tape";

export function loadTape(path?: string): Tape {
  if (!path) return SAMPLE_TAPE;
  const tape = JSON.parse(readFileSync(path, "utf8")) as Tape;
  if (!tape.start || !tape.screens?.[tape.start] || !Array.isArray(tape.script)) throw new Error(`${path} is not a Lazy AI tape`);
  return tape;
}
