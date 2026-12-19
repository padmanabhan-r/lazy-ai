import { describe, expect, it } from "vitest";
import { EXAMPLES, systemPrompt } from "../src/prompt";
import { render } from "../src/render";

describe("the prompt", () => {
  it("every example parses cleanly and renders", () => {
    for (const [name, source] of Object.entries(EXAMPLES)) {
      const r = render(source, "web");
      expect(r.errors, name).toEqual([]);
      expect(r.valid, name).toBe(true);
    }
  });

  it("HOME offers six choices, the last \"Something else\"", () => {
    const r = render(EXAMPLES.HOME, "web");
    const labels = r.interaction.choices.map((c) => c.label);
    expect(labels.length).toBe(6);
    expect(labels.at(-1)).toBe("Something else");
    for (const l of labels) expect(l.length).toBeLessThanOrEqual(28);
  });

  it("every example that asks something ends with exactly one thing to tap", () => {
    for (const name of ["HOME", "MESSAGE_ASK", "MESSAGE_RESULT", "HEALTH"] as const) {
      const i = render(EXAMPLES[name], "web").interaction;
      const things = (i.choices.length ? 1 : 0) + (i.confirm ? 1 : 0) + (i.form ? 1 : 0);
      expect(things, name).toBe(1);
    }
  });

  it("the rules forbid open questions without choices", () => {
    expect(systemPrompt()).toContain("Never ask an open question without Choices");
    expect(systemPrompt()).toContain("Ask any detail that has a short list of likely answers (what went wrong, which company, how often) with Choices, one at a time, before a Form");
  });

  it("the rules ask for a full answer, as good as the best chat assistant", () => {
    const p = systemPrompt();
    expect(p).toContain("You are Lazy AI.");
    expect(p).toMatch(/as well as the best chat assistant/);
    expect(p).not.toMatch(/Brick|text message|SMS/);
  });
});

describe("the prompt with tools", () => {
  it("without tools, forbids live facts", () => {
    expect(systemPrompt()).toContain("Never invent facts you cannot know");
    expect(systemPrompt()).not.toContain("search_web");
  });

  it("with tools, says to look things up and never to guess what was not looked up", () => {
    const p = systemPrompt({ tools: ["today", "weather", "search_web"], photos: true });
    expect(p).toContain("You can look things up before you answer: today, weather, search_web.");
    expect(p).toContain("Never state a live fact (a price, time, news, weather) you did not look up.");
    expect(p).toContain("When they show a photo");
    expect(p).not.toContain("Never invent facts you cannot know");
  });
});

describe("the engine's prompt", () => {
  it("tells the model about the tools its brain has", async () => {
    const { Engine } = await import("../src/engine");
    const { FakeBrain } = await import("./helpers");
    const brain = Object.assign(new FakeBrain([]), { toolNames: ["today", "weather"] });
    const e = new Engine({ brain });
    expect((e as unknown as { system: string }).system).toContain("You can look things up before you answer: today, weather.");
  });
});
