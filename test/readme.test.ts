import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { render } from "../src/render";
import { loadTape } from "../src/tape-file";
import { SAMPLE_TAPE } from "../src/tape";

describe("the README", () => {
  it("shows OpenUI Lang beside the screen it draws, and the Lang parses cleanly", () => {
    const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
    const start = readme.indexOf("<table>");
    const table = readme.slice(start, readme.indexOf("</table>", start));
    const lang = table.match(/```\n([\s\S]*?)```/)![1]!.trim();
    const r = render(lang, "web");
    expect(r.errors).toEqual([]);
    const titles = r.screen!.filter((b) => b.kind === "title").map((b) => (b as { text: string }).text);
    expect(titles.length).toBeGreaterThan(0);
    for (const title of titles) expect(table).toContain(title);
    expect(table).toMatch(/<img src="assets\/screens\/[\w-]+\.jpg"/);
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
