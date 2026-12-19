import { describe, expect, it } from "vitest";
import { readReply } from "../src/reply";
import type { Interaction } from "../src/library";

const screen: Interaction = {
  choices: [
    { n: 1, label: "Pizza night", does: { kind: "assistant", message: "Pizza night" } },
    { n: 2, label: "Thai curry", does: { kind: "assistant", message: "Thai curry" } },
    { n: 3, label: "160", does: { kind: "assistant", message: "160" } },
  ],
};

const picked = (text: string, s: Interaction = screen) => {
  const r = readReply(text, s);
  return r.kind === "pick" ? r.choice.n : r.kind;
};

describe("readReply", () => {
  it.each([
    ["2", 2],
    [" 2 ", 2],
    ["2.", 2],
    ["2)", 2],
    ["#2", 2],
    ["option 2", 2],
    ["2 please", 2],
    ["two", 2],
    ["Two!", 2],
    ["the second one", 2],
    ["2nd", 2],
    ["one", 1],
    ["number one", 1],
    ["last", 3],
    ["2 Thai curry", 2],
    ["thai", 2],
    ["PIZZA NIGHT", 1],
    ["pizza", 1],
  ])("reads %j as option %i", (text, n) => {
    expect(picked(text)).toBe(n);
  });

  it("picks a choice whose label is a number by its label, not its position", () => {
    expect(picked("160")).toBe(3);
  });

  it("says when a number is not on the screen", () => {
    expect(readReply("7", screen)).toEqual({ kind: "missing", n: 7 });
    expect(readReply("seven", screen)).toEqual({ kind: "missing", n: 7 });
  });

  it("passes free text through", () => {
    expect(readReply("actually can we do sushi", screen)).toEqual({ kind: "text", text: "actually can we do sushi" });
    expect(readReply("4 people are coming", screen)).toEqual({ kind: "text", text: "4 people are coming" });
  });

  it("reads yes and no when the screen asks", () => {
    const confirm: Interaction = { choices: [], confirm: { question: "Book it?", yes: { kind: "start-over" }, no: { kind: "start-over" } } };
    for (const yes of ["yes", "Y", "yep", "Yeah!", "ok", "sure", "go ahead", "yes please"]) {
      expect(readReply(yes, confirm)).toEqual({ kind: "confirm", yes: true });
    }
    for (const no of ["no", "N", "nope", "nah", "no thanks", "cancel"]) {
      expect(readReply(no, confirm)).toEqual({ kind: "confirm", yes: false });
    }
    expect(readReply("maybe later", confirm).kind).toBe("text");
  });

  it("lets yes pick a choice labelled Yes", () => {
    const s: Interaction = {
      choices: [
        { n: 1, label: "Yes", does: { kind: "start-over" } },
        { n: 2, label: "No", does: { kind: "start-over" } },
      ],
    };
    expect(picked("yep", s)).toBe(1);
    expect(picked("nah", s)).toBe(2);
  });

  it("knows the commands that work everywhere", () => {
    for (const t of ["menu", "MENU", "start over", "restart"]) expect(readReply(t, screen)).toEqual({ kind: "command", command: "menu" });
    for (const t of ["start", "/start", "START"]) expect(readReply(t, screen)).toEqual({ kind: "command", command: "start" });
    for (const t of ["stop", "STOP", "/stop", "unsubscribe", "Stop."]) expect(readReply(t, screen)).toEqual({ kind: "command", command: "stop" });
    for (const t of ["help", "?"]) expect(readReply(t, screen)).toEqual({ kind: "command", command: "help" });
  });

  it("treats everything as text when nothing is on screen", () => {
    expect(readReply("2", undefined)).toEqual({ kind: "text", text: "2" });
  });
});
