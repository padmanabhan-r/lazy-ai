import { describe, expect, it } from "vitest";
import { describeTurn, NebiusBrain, PhotoReader, DEFAULT_MODEL, PHOTO_MODEL, type ChatClient } from "../src/brain";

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

  it("tells the model where the person is by their phone's time zone", () => {
    expect(describeTurn({ kind: "start", text: "hi" }, "web", "en", "America/New_York")).toMatch(/They are in the New York time zone \(America\/New_York\)/);
    expect(describeTurn({ kind: "start", text: "hi" }, "web", "en")).not.toMatch(/time zone/);
  });
});

describe("NebiusBrain with tools", () => {
  type Msg = { content?: string | null; tool_calls?: { id: string; type: "function"; function: { name: string; arguments: string } }[] };
  function scripted(messages: Msg[]) {
    const calls: Record<string, unknown>[] = [];
    const client: ChatClient = {
      chat: { completions: { create: async (body) => { calls.push(structuredClone(body)); return { choices: [{ message: messages.shift() ?? { content: "" } }] }; } } },
    };
    return { client, calls };
  }
  const ran: { name: string; args: unknown }[] = [];
  const tools = {
    definitions: () => [{ type: "function" as const, function: { name: "weather", description: "Weather", parameters: { type: "object", properties: {} } } }],
    run: async (name: string, args: Record<string, unknown>) => {
      ran.push({ name, args });
      return { label: "Weather in Pune", text: "Pune: 30°C, sunny" };
    },
  };
  const req = { system: "SYS", history: [], turn: { kind: "text" as const, text: "weather?" }, prompt: "weather in Pune?", channel: "web" as const, memo: {} };

  it("runs the tool the model asks for, gives it the result, and returns the screen it writes after", async () => {
    const { client, calls } = scripted([
      { content: null, tool_calls: [{ id: "c1", type: "function", function: { name: "weather", arguments: '{"place":"Pune"}' } }] },
      { content: "root = Sms([])" },
    ]);
    const reply = await new NebiusBrain({ client, tools }).write(req);
    expect(ran).toEqual([{ name: "weather", args: { place: "Pune" } }]);
    expect(calls[0]!.tools).toEqual(tools.definitions());
    expect((calls[1]!.messages as unknown[]).slice(-2)).toEqual([
      { role: "assistant", content: null, tool_calls: [{ id: "c1", type: "function", function: { name: "weather", arguments: '{"place":"Pune"}' } }] },
      { role: "tool", tool_call_id: "c1", content: "Pune: 30°C, sunny" },
    ]);
    expect(reply).toEqual({ text: "root = Sms([])", lookups: ["Weather in Pune"] });
  });

  it("stops offering tools after three rounds so the model has to answer", async () => {
    const call = { content: null, tool_calls: [{ id: "c", type: "function" as const, function: { name: "weather", arguments: "{}" } }] };
    const { client, calls } = scripted([call, call, call, { content: "root = Sms([])" }]);
    const reply = await new NebiusBrain({ client, tools }).write(req);
    expect(calls).toHaveLength(4);
    expect(calls[3]!.tool_choice).toBe("none");
    expect(reply.text).toBe("root = Sms([])");
  });

  it("reads arguments the model wrote badly as no arguments", async () => {
    ran.length = 0;
    const { client } = scripted([
      { content: null, tool_calls: [{ id: "c1", type: "function", function: { name: "weather", arguments: "{place: Pune" } }] },
      { content: "root = Sms([])" },
    ]);
    await new NebiusBrain({ client, tools }).write(req);
    expect(ran).toEqual([{ name: "weather", args: {} }]);
  });

  it("gives each tool the person's time zone", async () => {
    const seen: unknown[] = [];
    const spy = { ...tools, run: async (name: string, args: Record<string, unknown>, _s?: AbortSignal, ctx?: unknown) => (seen.push(ctx), tools.run(name, args)) };
    const { client } = scripted([
      { content: null, tool_calls: [{ id: "c1", type: "function", function: { name: "today", arguments: "{}" } }] },
      { content: "root = Sms([])" },
    ]);
    await new NebiusBrain({ client, tools: spy }).write({ ...req, timeZone: "Europe/London" });
    expect(seen).toEqual([{ timeZone: "Europe/London" }]);
  });
});

describe("PhotoReader", () => {
  it("asks the vision model to write out the photo and returns its words", async () => {
    const { client, calls } = fakeClient("BESCOM bill, Rs 1,846 due 28 Dec");
    const text = await new PhotoReader({ client }).read("data:image/jpeg;base64,AAAA");
    expect(text).toBe("BESCOM bill, Rs 1,846 due 28 Dec");
    expect(calls[0]!.model).toBe(PHOTO_MODEL);
    const content = (calls[0]!.messages as { content: { type: string; image_url?: { url: string } }[] }[])[0]!.content;
    expect(content.find((p) => p.type === "image_url")!.image_url!.url).toBe("data:image/jpeg;base64,AAAA");
  });
});
