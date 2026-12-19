import { describe, expect, it } from "vitest";
import { describeTurn, NebiusBrain, DEFAULT_MODEL, type ChatClient } from "../src/brain";

function fakeClient(content: string | null) {
  const calls: Record<string, unknown>[] = [];
  const client: ChatClient = {
    chat: {
      completions: {
        create: async (body) => {
          calls.push(body);
          return { choices: [{ message: { content } }], usage: { prompt_tokens: 10, completion_tokens: 20 } };
        },
      },
    },
  };
  return { client, calls };
}

describe("NebiusBrain", () => {
  it("asks the default model with room to think, the system prompt, history and the turn", async () => {
    const { client, calls } = fakeClient("root = Sms([])");
    const brain = new NebiusBrain({ client });
    const reply = await brain.write({
      system: "SYS",
      history: [{ role: "user", content: "u" }, { role: "assistant", content: "a" }],
      turn: { kind: "text", text: "hi" },
      prompt: "They texted: hi",
      channel: "sms",
      memo: {},
    });
    expect(reply.text).toBe("root = Sms([])");
    expect(calls[0]).toMatchObject({ model: DEFAULT_MODEL, temperature: 0.3 });
    expect(calls[0]!.max_tokens).toBeGreaterThanOrEqual(1500);
    expect(calls[0]!.messages).toEqual([
      { role: "system", content: "SYS" },
      { role: "user", content: "u" },
      { role: "assistant", content: "a" },
      { role: "user", content: "They texted: hi" },
    ]);
  });

  it("never asks for fewer than 1500 tokens", async () => {
    const { client, calls } = fakeClient(null);
    const brain = new NebiusBrain({ client, maxTokens: 300 });
    const reply = await brain.write({ system: "", history: [], turn: { kind: "start", text: "" }, prompt: "", channel: "sms", memo: {} });
    expect(calls[0]!.max_tokens).toBe(1500);
    expect(reply.text).toBe("");
  });
});

describe("describeTurn", () => {
  it("writes each kind of turn for the model", () => {
    expect(describeTurn({ kind: "pick", n: 2, label: "Omelette", message: "Make it", context: { serves: 2 } }, "whatsapp")).toBe(
      'They replied 2, picking "Omelette". Message: "Make it". Context: {"serves":2}',
    );
    expect(describeTurn({ kind: "form", title: "Bill", values: { total: 80, note: null } }, "sms")).toBe(
      'They filled in the form "Bill":\ntotal = 80\nnote = (skipped)',
    );
    expect(describeTurn({ kind: "start", text: "hi" }, "telegram")).toBe('A new conversation (via Telegram). Their first text: "hi"');
  });
});

describe("the person's language", () => {
  it("tells the model which language the person reads", () => {
    expect(describeTurn({ kind: "start", text: "hi" }, "telegram", "hi")).toMatch(/The person reads Hindi\. Write everything in Hindi/);
    expect(describeTurn({ kind: "start", text: "hi" }, "telegram")).not.toMatch(/The person reads/);
  });
});
