import { describe, expect, it } from "vitest";
import { charFits, isGsm, plainText, segmentInfo, smsFits, splitMessage } from "../src/sms";

describe("segments", () => {
  it("fits 160 GSM characters in one segment and 153 per segment after", () => {
    expect(segmentInfo("a".repeat(160))).toEqual({ encoding: "GSM-7", units: 160, segments: 1 });
    expect(segmentInfo("a".repeat(161))).toEqual({ encoding: "GSM-7", units: 161, segments: 2 });
    expect(segmentInfo("a".repeat(306)).segments).toBe(2);
    expect(segmentInfo("a".repeat(307)).segments).toBe(3);
  });

  it("counts the extension characters twice", () => {
    expect(segmentInfo("{}[]~^|\\€").units).toBe(18);
    expect(segmentInfo("€".repeat(80)).segments).toBe(1);
    expect(segmentInfo("€".repeat(81)).segments).toBe(2);
  });

  it("switches to Unicode for other scripts, at 70 and 67", () => {
    expect(isGsm("नमस्ते")).toBe(false);
    expect(segmentInfo("ह".repeat(70))).toEqual({ encoding: "UCS-2", units: 70, segments: 1 });
    expect(segmentInfo("ह".repeat(71)).segments).toBe(2);
  });

  it("counts nothing as no segments", () => {
    expect(segmentInfo("").segments).toBe(0);
  });
});

describe("plainText", () => {
  it("swaps typographic characters for GSM ones and drops emoji", () => {
    const out = plainText("“Hi” – it’s… ready • now 🎉 ₹500");
    expect(out).toBe(`"Hi" - it's... ready - now Rs 500`);
    expect(isGsm(out)).toBe(true);
  });

  it("keeps real letters in other scripts", () => {
    expect(plainText("नमस्ते — दोस्त")).toBe("नमस्ते - दोस्त");
  });

  it("tidies blank lines and trailing spaces", () => {
    expect(plainText("a  \n\n\n\nb")).toBe("a\n\nb");
  });
});

describe("splitMessage", () => {
  const fits3 = smsFits(3);

  it("leaves a short text alone", () => {
    expect(splitMessage("Hello", fits3)).toEqual(["Hello"]);
    expect(splitMessage("   ", fits3)).toEqual([]);
  });

  it("cuts between paragraphs first, and numbers the parts", () => {
    const para = (c: string) => c.repeat(300);
    const parts = splitMessage(`${para("a")}\n\n${para("b")}\n\n${para("c")}`, fits3);
    expect(parts).toEqual([`(1/3) ${para("a")}`, `(2/3) ${para("b")}`, `(3/3) ${para("c")}`]);
    for (const p of parts) expect(fits3(p, 0)).toBe(true);
  });

  it("cuts a long paragraph by lines, then words, then characters", () => {
    const words = Array.from({ length: 200 }, (_, i) => `word${i}`).join(" ");
    const parts = splitMessage(words, smsFits(1));
    expect(parts.length).toBeGreaterThan(5);
    for (const p of parts) expect(segmentInfo(p).segments).toBe(1);
    expect(parts.map((p) => p.replace(/^\(\d+\/\d+\) /, "")).join(" ")).toBe(words);

    const blob = "x".repeat(400);
    const blobParts = splitMessage(blob, smsFits(1));
    expect(blobParts.map((p) => p.replace(/^\(\d+\/\d+\) /, "")).join("")).toBe(blob);
  });

  it("keeps short paragraphs together", () => {
    const parts = splitMessage(`${"a".repeat(200)}\n\nshort\n\n${"b".repeat(400)}`, fits3);
    expect(parts[0]).toBe(`(1/2) ${"a".repeat(200)}\n\nshort`);
  });

  it("counts characters for apps that do", () => {
    expect(splitMessage("a".repeat(50), charFits(20)).length).toBe(4);
  });
});
