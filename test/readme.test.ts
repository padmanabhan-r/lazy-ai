import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { render } from "../src/render";
import { loadTape } from "../src/tape-file";
import { SAMPLE_TAPE } from "../src/tape";

describe("the README", () => {
  it("shows OpenUI Lang beside the exact text it renders to", () => {
    const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
    const start = readme.indexOf("<table>");
    const table = readme.slice(start, readme.indexOf("</table>", start));
    const [lang, text] = [...table.matchAll(/```\n([\s\S]*?)```/g)].map((m) => m[1]!.trim());
    const r = render(lang!, "sms");
    expect(r.errors).toEqual([]);
    expect(r.text).toBe(text);
  });
});

describe("loadTape", () => {
  it("uses the built-in sample with no file and no recording, and loads a saved one", () => {
    expect(loadTape(undefined, "no/recording/here.json")).toBe(SAMPLE_TAPE);
    const dir = mkdtempSync(join(tmpdir(), "lazy-ai-"));
    const file = join(dir, "tape.json");
    writeFileSync(file, JSON.stringify({ name: "t", start: "a", screens: { a: { lang: "root = Sms([])" } }, script: ["hi"] }));
    expect(loadTape(file).start).toBe("a");
    writeFileSync(file, JSON.stringify({ name: "t" }));
    expect(() => loadTape(file)).toThrow(/not a Lazy AI tape/);
  });
});
