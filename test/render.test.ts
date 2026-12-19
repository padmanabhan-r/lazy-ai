import { describe, expect, it } from "vitest";
import { cleanSource, render } from "../src/render";
import { EXAMPLES } from "../src/prompt";

const MENU = `root = Sms([title, intro, menu])
title = Title("Dinner tonight")
intro = Text("Three ideas from what you have.")
menu = Choices([a, b, c])
a = Choice("Fried rice")
b = Choice("Omelette", @ToAssistant("Make the omelette", {serves: 2}))
c = Choice("Start over", @StartOver())`;

describe("render", () => {
  it("draws a title, text and numbered choices as a plain text", () => {
    const r = render(MENU, "sms");
    expect(r.valid).toBe(true);
    expect(r.text).toBe(
      "DINNER TONIGHT\nThree ideas from what you have.\n\n1) Fried rice\n2) Omelette\n3) Start over\nReply 1, 2 or 3",
    );
    expect(r.messages).toEqual([r.text]);
  });

  it("collects what each choice does, read from OpenUI actions", () => {
    const { interaction } = render(MENU, "sms");
    expect(interaction.choices.map((c) => c.does)).toEqual([
      { kind: "assistant", message: "Fried rice" },
      { kind: "assistant", message: "Make the omelette", context: { serves: 2 } },
      { kind: "start-over" },
    ]);
  });

  it("numbers choices across two lists without starting again at 1", () => {
    const r = render(
      `root = Sms([a, b])
a = Choices([Choice("One"), Choice("Two")])
b = Choices([Choice("Three")], "Or pick 3")`,
      "sms",
    );
    expect(r.interaction.choices.map((c) => c.n)).toEqual([1, 2, 3]);
    expect(r.text).toContain("3) Three\nOr pick 3");
  });

  it("does the sums with OpenUI functions and operators", () => {
    const r = render(
      `root = Sms([f, g, h])
f = Fact("Tip", @Money(@Percent(80, 15)))
g = Fact("Each", @Money((186.4 + @Percent(186.4, 18)) / 4))
h = Text(@Round(2.567, 1) + " and " + @Ceil(54.2) + " and " + @Sum([1, 2, 3]))`,
      "sms",
    );
    expect(r.text).toBe("Tip: $12.00\n\nEach: $54.99\n\n2.6 and 55 and 6");
  });

  it("draws cards, lists, facts, a meter and a link", () => {
    const r = render(
      `root = Sms([card, list, facts, meter, link])
card = Card("Table for 4", [Text("Friday 8pm"), Fact("Name", "Asha")])
list = List(["Passport", "Charger"])
facts = Facts([Fact("Ref", "QX12"), Fact("Seats", 4)])
meter = Meter("Score", 2, 3)
link = Link("Map", "https://example.com/map")`,
      "sms",
    );
    expect(r.text).toBe(
      [
        "--- Table for 4 ---\nFriday 8pm\nName: Asha",
        "- Passport\n- Charger",
        "Ref: QX12\nSeats: 4",
        "Score: #######--- 2/3",
        "Map: https://example.com/map",
      ].join("\n\n"),
    );
  });

  it("numbers a list of steps differently from choices", () => {
    const r = render(`root = Sms([l])\nl = List(["Boil", "Drain"], "numbered")`, "sms");
    expect(r.text).toBe("1. Boil\n2. Drain");
    expect(r.interaction.choices).toEqual([]);
  });

  it("asks a yes or no with Confirm", () => {
    const r = render(`root = Sms([c])\nc = Confirm("Book it?", @ToAssistant("Book the table"))`, "sms");
    expect(r.text).toBe("Book it?\nReply YES or NO");
    expect(r.interaction.confirm?.yes).toEqual({ kind: "assistant", message: "Book the table" });
    expect(r.interaction.confirm?.no).toEqual({ kind: "assistant", message: "No: Book it?" });
  });

  it("hands a form to the engine instead of drawing it", () => {
    const r = render(
      `root = Sms([t, f])
t = Title("Split")
f = Form([Field("total", "How much?", "money"), Field("who", "Who paid?", "pick", ["Me", "Sam"]), Field("note", "Any note?", "text", null, true)], "Bill")`,
      "sms",
    );
    expect(r.text).toBe("SPLIT");
    expect(r.interaction.form).toEqual({
      title: "Bill",
      fields: [
        { name: "total", question: "How much?", kind: "money", options: undefined, optional: false },
        { name: "who", question: "Who paid?", kind: "pick", options: ["Me", "Sam"], optional: false },
        { name: "note", question: "Any note?", kind: "text", options: undefined, optional: true },
      ],
    });
  });

  it("styles the same screen for WhatsApp and Telegram", () => {
    const src = `root = Sms([t, f])\nt = Title("Tea <& coffee>")\nf = Fact("Cost", "$3")`;
    expect(render(src, "whatsapp").text).toBe("*Tea <& coffee>*\nCost: *$3*");
    expect(render(src, "telegram").text).toBe("<b>Tea &lt;&amp; coffee&gt;</b>\nCost: <b>$3</b>");
  });

  it("keeps a plain text in the GSM alphabet", () => {
    const r = render(`root = Sms([t])\nt = Text("It’s “done” — really… 🎉")`, "sms");
    expect(r.text).toBe(`It's "done" - really...`);
  });

  it("drops what models wrap around the code", () => {
    const wrapped = "<think>Let me plan.</think>\nSure! Here it is:\n```openui\nroot = Sms([t])\nt = Title(\"Hi\")\n```";
    expect(cleanSource(wrapped)).toBe('root = Sms([t])\nt = Title("Hi")');
    expect(render(wrapped, "sms").text).toBe("HI");
  });

  it("skips an unknown component, draws the rest, and reports it", () => {
    const r = render(`root = Sms([t, x])\nt = Title("Hi")\nx = Carousel(["a"])`, "sms");
    expect(r.drawn).toBe(true);
    expect(r.valid).toBe(false);
    expect(r.text).toBe("HI");
    expect(r.errors.join(" ")).toMatch(/Carousel/);
  });

  it("draws what arrived of an answer that was cut off", () => {
    const r = render(`root = Sms([t, menu])\nt = Title("Pick")\nmenu = Choices([Choice("Tea"), Choice("Cof`, "sms");
    expect(r.drawn).toBe(true);
    expect(r.valid).toBe(false);
    expect(r.interaction.choices.map((c) => c.label)).toEqual(["Tea", "Cof"]);
  });

  it("reports a reference that was never defined", () => {
    const r = render(`root = Sms([t, missing])\nt = Title("Hi")`, "sms");
    expect(r.text).toBe("HI");
    expect(r.errors.join(" ")).toMatch(/missing/);
  });

  it("drops a component missing a required prop", () => {
    const r = render(`root = Sms([t, f])\nt = Title("Hi")\nf = Fact("Only a label")`, "sms");
    expect(r.text).toBe("HI");
    expect(r.valid).toBe(false);
  });

  it("draws nothing for prose, and says why", () => {
    const r = render("Sure, here's a menu: 1) tea 2) coffee", "sms");
    expect(r.drawn).toBe(false);
    expect(r.messages).toEqual([]);
    expect(r.errors.join(" ")).toMatch(/root/);
  });

  it("draws nothing for an empty answer", () => {
    expect(render("", "sms").drawn).toBe(false);
  });

  it("renders every example the model is shown, cleanly", () => {
    for (const ex of Object.values(EXAMPLES)) {
      const r = render(ex, "sms");
      expect(r.errors, ex).toEqual([]);
      expect(r.valid).toBe(true);
    }
  });

  it("cuts a long screen into numbered texts of at most three segments", () => {
    const items = Array.from({ length: 30 }, (_, i) => `"Item number ${i + 1} on a long list"`).join(", ");
    const r = render(`root = Sms([l, c])\nl = List([${items}])\nc = Choices([Choice("Done"), Choice("More")])`, "sms");
    expect(r.messages.length).toBeGreaterThan(1);
    r.messages.forEach((m, i) => {
      expect(m.startsWith(`(${i + 1}/${r.messages.length}) `)).toBe(true);
      expect(m.length).toBeLessThanOrEqual(459);
    });
    // The choices stay together in the last text.
    expect(r.messages.at(-1)).toContain("1) Done\n2) More\nReply 1 or 2");
  });

  it("an evaluation error makes the screen invalid", () => {
    const r = render(`root = Sms([t, x])\nt = Title("Total")\nx = Text(@Money("1" + "2"))`, "sms");
    expect(r.valid).toBe(false);
    expect(r.errors.length).toBeGreaterThan(0);
  });

  it("writes rupees with Indian grouping", () => {
    const r = render(`root = Sms([a, b])\na = Fact("Total", @Money(110000, "Rs "))\nb = Fact("Each", @Money(1234567.5, "₹"))`, "telegram");
    expect(r.text).toContain("Rs 1,10,000.00");
    expect(r.text).toContain("₹12,34,567.50");
  });
});
