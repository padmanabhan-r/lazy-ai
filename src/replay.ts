/**
 * Plays the sample conversation through the real engine and renderer, with no model and no key. It answers each
 * reply with the screen the tape says comes next.
 */
import type { Brain, BrainReply, BrainRequest, Turn } from "./brain";
import { SAMPLE_TAPE, type Edge, type Tape } from "./tape";

interface ReplayMemo {
  at?: string;
  vars?: Record<string, string | number | boolean | null>;
}

export const OFF_PATH_NOTE =
  "This is the sample, so it only knows its recorded paths. Reply with one of the numbers. With a model key, Lazy AI answers anything.";

/** Fills {{name}} in a screen: numbers as they are, text escaped for a string. */
export function fill(lang: string, vars: Record<string, unknown>): string {
  return lang.replace(/\{\{(\w+)\}\}/g, (_, name: string) => {
    const v = vars[name];
    if (typeof v === "number" && Number.isFinite(v)) return String(v);
    if (v === undefined || v === null) return "0";
    return String(v).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, " ");
  });
}

function keysFor(turn: Turn): string[] {
  switch (turn.kind) {
    case "start":
      return ["start"];
    case "pick":
      return [String(turn.n), "*"];
    case "confirm":
      return [turn.yes ? "yes" : "no", "*"];
    case "form":
      return ["form", "*"];
    case "text":
      return ["text"];
  }
}

export class ReplayBrain implements Brain {
  readonly name = "replay";
  readonly live = false;

  constructor(readonly tape: Tape = SAMPLE_TAPE) {}

  async write(req: BrainRequest): Promise<BrainReply> {
    const memo = req.memo as ReplayMemo;
    const vars = (memo.vars ??= {});
    const { turn } = req;

    if (turn.kind === "start") {
      memo.at = this.tape.start;
      return this.reply(memo.at, vars);
    }
    const here = this.tape.screens[memo.at ?? ""];
    if (!here) {
      memo.at = this.tape.start;
      return { text: this.screen(memo.at, vars) };
    }
    const on = here.on ?? {};
    let edge: Edge | undefined;
    for (const key of keysFor(turn)) {
      edge = on[key];
      if (edge) break;
    }
    if (!edge && turn.kind === "text") {
      for (const [key, e] of Object.entries(on)) {
        if (key.startsWith("~") && new RegExp(key.slice(1), "i").test(turn.text)) {
          edge = e;
          break;
        }
      }
    }
    if (!edge) return { text: this.screen(memo.at!, vars), note: OFF_PATH_NOTE };

    if (turn.kind === "form") Object.assign(vars, turn.values);
    const { to, set, add } = typeof edge === "string" ? { to: edge, set: undefined, add: undefined } : edge;
    if (set) Object.assign(vars, set);
    for (const [k, n] of Object.entries(add ?? {})) vars[k] = (Number(vars[k]) || 0) + n;
    memo.at = to;
    return this.reply(to, vars);
  }

  private reply(id: string, vars: Record<string, unknown>): BrainReply {
    const lookups = this.tape.screens[id]?.lookups;
    return lookups?.length ? { text: this.screen(id, vars), lookups } : { text: this.screen(id, vars) };
  }

  private screen(id: string, vars: Record<string, unknown>): string {
    const s = this.tape.screens[id];
    if (!s) throw new Error(`The sample has no screen called ${id}`);
    return fill(s.lang, vars);
  }
}
