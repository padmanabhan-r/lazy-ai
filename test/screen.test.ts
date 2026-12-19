import { describe, expect, it } from "vitest";
import { Engine } from "../src/engine";
import { RateLimiter } from "../src/limits";
import { parseSource, render } from "../src/render";
import { toScreen } from "../src/screen";
import { BILL_RESULT } from "./fixtures";
import { FakeBrain } from "./helpers";

const open = () => new RateLimiter([{ ms: 60_000, max: 1000 }]);
const web = (text: string) => ({ channel: "web" as const, from: "web:live:tab-0001", text });

const BILL_FORM = `root = Sms([title, form])
title = Title("Split the bill")
form = Form([total, people, tip])
total = Field("total", "How much was the bill?", "money")
people = Field("people", "How many people are paying?", "number")
tip = Field("tip", "Tip, in percent?", "percent", null, true)`;

describe("the screen renderer", () => {
  it("the bill result becomes a card with three facts", async () => {
    const r = render(BILL_RESULT, "web");
    expect(r.screen).toEqual([
      { kind: "title", text: "Split the bill" },
      {
        kind: "card",
        title: "4 people, 18% tip",
        blocks: [
          {
            kind: "facts",
            items: [
              { label: "Bill", value: "$186.40" },
              { label: "Tip", value: "$33.55" },
              { label: "Each pays", value: "$54.99" },
            ],
          },
        ],
      },
    ]);
    const e = new Engine({ brain: new FakeBrain([BILL_RESULT]), limiter: open() });
    const out = await e.handle(web("split it"));
    expect(out.choices).toEqual([
      { n: 1, label: "Round each up" },
      { n: 2, label: "Split another bill" },
      { n: 3, label: "Main menu" },
    ]);
    expect(out.screen).toEqual(r.screen);
  });

  it("draws text, lists, a lone fact, a meter, a link and a divider", () => {
    const src = `root = Sms([t, x, l, f, d, m, k])
t = Title("Quiz")
x = Text("Well done.")
l = List(["Boil water", "Add rice"], "numbered")
f = Fact("Score", 6)
d = Divider()
m = Meter("Score", 6, 10)
k = Link("Rules", "https://example.com")`;
    expect(render(src, "web").screen).toEqual([
      { kind: "title", text: "Quiz" },
      { kind: "text", text: "Well done." },
      { kind: "list", items: ["Boil water", "Add rice"], numbered: true },
      { kind: "facts", items: [{ label: "Score", value: "6" }] },
      { kind: "divider" },
      { kind: "meter", label: "Score", value: 6, max: 10 },
      { kind: "link", label: "Rules", url: "https://example.com" },
    ]);
  });

  it("toScreen of nothing is an empty screen", () => {
    expect(toScreen(null)).toEqual([]);
    expect(parseSource("").root).toBeNull();
  });

  it("a form step comes back as an ask", async () => {
    const e = new Engine({ brain: new FakeBrain([BILL_FORM]), limiter: open() });
    const first = await e.handle(web("Split a bill"));
    expect(first.ask).toEqual({ question: "How much was the bill?", kind: "money", step: 1, total: 3, optional: false, canGoBack: false });
    expect(first.screen).toEqual([{ kind: "title", text: "Split the bill" }]);
    const second = await e.handle(web("80"));
    expect(second.source).toBe("form");
    expect(second.ask).toMatchObject({ question: "How many people are paying?", kind: "number", step: 2, total: 3, canGoBack: true });
    expect(second.screen).toEqual([{ kind: "title", text: "Split the bill" }]);
    const third = await e.handle(web("4"));
    expect(third.ask).toMatchObject({ step: 3, optional: true });
  });

  it("a confirm comes back as a question with two buttons", async () => {
    const e = new Engine({ brain: new FakeBrain([`root = Sms([c])\nc = Confirm("Book it?")`]), limiter: open() });
    const out = await e.handle(web("book"));
    expect(out.confirm).toEqual({ question: "Book it?" });
    expect(out.choices).toEqual([]);
  });

  it("broken OpenUI Lang gives no screen and an error source", async () => {
    const e = new Engine({ brain: new FakeBrain(["nope", "still nope"]), limiter: open() });
    const out = await e.handle(web("hi"));
    expect(out.source).toBe("error");
    expect(out.screen).toBeUndefined();
    expect(out.messages[0]).toBe("That didn't work. Try again, or text MENU to start over.");
  });
});
