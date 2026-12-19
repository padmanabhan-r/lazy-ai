import type { Brain, BrainReply, BrainRequest } from "../src/brain";

/** A brain that answers from a list and remembers what it was asked. */
export class FakeBrain implements Brain {
  readonly name = "fake";
  readonly live = true;
  readonly asked: BrainRequest[] = [];
  constructor(private readonly answers: (string | BrainReply | ((req: BrainRequest) => string) | Error)[]) {}

  async write(req: BrainRequest): Promise<BrainReply> {
    this.asked.push(structuredClone({ ...req, signal: undefined }));
    const next = this.answers.shift();
    if (next === undefined) throw new Error("FakeBrain ran out of answers");
    if (next instanceof Error) throw next;
    if (typeof next === "object") return next;
    return { text: typeof next === "function" ? next(req) : next };
  }
}

export const HOME = `root = Sms([t, m])
t = Title("Brick")
m = Choices([Choice("Split a bill"), Choice("Quiz"), Choice("Home", @StartOver())])`;

export const FORM = `root = Sms([t, f])
t = Title("Split the bill")
f = Form([Field("total", "How much?", "money"), Field("people", "How many?", "number")])`;

export const CONFIRM = `root = Sms([c])\nc = Confirm("Book it?")`;

/** A clock the test moves by hand. */
export function clock(start = Date.UTC(2026, 11, 18, 12)) {
  let t = start;
  return { now: () => t, advance: (ms: number) => (t += ms) };
}
