import { describe, expect, it } from "vitest";
import { askField, readAnswer, startForm, stepForm } from "../src/form";
import { readNumber, readYesNo, wordsToNumber } from "../src/words";
import { styleFor } from "../src/style";
import { render } from "../src/render";
import type { FieldSpec } from "../src/library";

const sms = styleFor("sms");

describe("numbers people text", () => {
  it.each([
    ["4", 4],
    ["four", 4],
    ["twenty five", 25],
    ["twenty-five", 25],
    ["a dozen", 12],
    ["two hundred", 200],
    ["$186.40", 186.4],
    ["1,200", 1200],
    ["2k", 2000],
    ["Rs 500", 500],
    ["4 people", 4],
    ["about 30 bucks", 30],
    ["five of us", 5],
  ])("reads %j as %d", (text, n) => {
    expect(readNumber(text)).toBe(n);
  });

  it("finds no number where there is none", () => {
    expect(readNumber("lots")).toBeNull();
    expect(wordsToNumber("a")).toBeNull();
    expect(readYesNo("perhaps")).toBeNull();
  });
});

describe("form fields", () => {
  const f = (kind: FieldSpec["kind"], extra: Partial<FieldSpec> = {}): FieldSpec => ({ name: "x", question: "Q?", kind, ...extra });

  it("checks each kind of answer", () => {
    expect(readAnswer(f("money"), "$12.345")).toEqual({ ok: true, value: 12.35 });
    expect(readAnswer(f("money"), "free")).toMatchObject({ ok: false });
    expect(readAnswer(f("percent"), "18%")).toEqual({ ok: true, value: 18 });
    expect(readAnswer(f("percent"), "no tip")).toEqual({ ok: true, value: 0 });
    expect(readAnswer(f("percent"), "150")).toMatchObject({ ok: false });
    expect(readAnswer(f("number"), "three")).toEqual({ ok: true, value: 3 });
    expect(readAnswer(f("yesno"), "yep")).toEqual({ ok: true, value: true });
    expect(readAnswer(f("yesno"), "dunno")).toMatchObject({ ok: false });
    expect(readAnswer(f("text"), "  Asha  ")).toEqual({ ok: true, value: "Asha" });
    expect(readAnswer(f("date"), "Fri 20 Dec")).toEqual({ ok: true, value: "Fri 20 Dec" });
  });

  it("takes a pick by number, by name or by part of a name", () => {
    const pick = f("pick", { options: ["Window seat", "Aisle seat"] });
    expect(readAnswer(pick, "2")).toEqual({ ok: true, value: "Aisle seat" });
    expect(readAnswer(pick, "window seat")).toEqual({ ok: true, value: "Window seat" });
    expect(readAnswer(pick, "aisle")).toEqual({ ok: true, value: "Aisle seat" });
    expect(readAnswer(pick, "two")).toEqual({ ok: true, value: "Aisle seat" });
    expect(readAnswer(pick, "3")).toMatchObject({ ok: false });
    expect(readAnswer(pick, "seat")).toMatchObject({ ok: false });
  });

  it("lets an optional field be skipped", () => {
    expect(readAnswer(f("text", { optional: true }), "skip")).toEqual({ ok: true, value: null });
    expect(readAnswer(f("text"), "skip")).toEqual({ ok: true, value: "skip" });
  });

  it("asks one question per text, re-asks on a bad answer, goes back, and finishes", () => {
    const form = startForm({
      fields: [
        { name: "total", question: "How much?", kind: "money" },
        { name: "seat", question: "Where?", kind: "pick", options: ["Window", "Aisle"] },
      ],
    });
    expect(askField(form, sms)).toBe("(1/2) How much?\nAn amount, like 24.50");

    const bad = stepForm(form, "loads", sms);
    expect(bad).toEqual({ done: false, reply: "I need an amount for that, like 24.50.\n(1/2) How much?\nAn amount, like 24.50" });

    expect(stepForm(form, "40", sms)).toEqual({
      done: false,
      reply: "(2/2) Where?\n1) Window\n2) Aisle\nReply with a number. BACK to change the last answer",
    });
    expect(stepForm(form, "back", sms)).toEqual({ done: false, reply: "(1/2) How much?\nAn amount, like 24.50" });
    stepForm(form, "45", sms);
    expect(stepForm(form, "aisle", sms)).toEqual({ done: true, values: { total: 45, seat: "Aisle" } });
  });

  it("uses a field's own hint instead of the English one", () => {
    const form = startForm({ fields: [{ name: "total", question: "बिल कितने का था?", kind: "money", hint: "जैसे 1200" }] });
    const asked = askField(form, sms);
    expect(asked).toContain("जैसे 1200");
    expect(asked).not.toContain("An amount, like 24.50");
  });

  it("reads a hint the model wrote on a Field", () => {
    const r = render(`root = Sms([f])\nf = Form([a, b])\na = Field("total", "बिल?", "money", null, null, "जैसे 1200")\nb = Field("people", "कितने लोग?", "number")`, "web");
    expect(r.interaction.form?.fields[0]?.hint).toBe("जैसे 1200");
  });

  it("names BACK and SKIP only where they are typed, not in the app", () => {
    const form = startForm({ fields: [{ name: "a", question: "A?", kind: "number" }, { name: "b", question: "B?", kind: "text", optional: true }] });
    stepForm(form, "1", sms);
    expect(askField(form, sms)).toMatch(/SKIP to leave it out. BACK to change the last answer/);
    expect(askField(form, styleFor("web"))).not.toMatch(/SKIP|BACK/);
  });
});
