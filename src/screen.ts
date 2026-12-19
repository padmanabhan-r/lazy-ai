/**
 * The screen renderer: the same evaluated OpenUI tree the text renderer draws, turned into blocks the app draws as
 * a native-feeling screen. What can be tapped (choices, a yes or no, a form) is not drawn here: the text renderer
 * already collects it as the screen's interaction, and the app draws it as big buttons under these blocks.
 */
import { isElementNode, type ElementNode } from "@openuidev/lang-core";
import type { FieldKind } from "./form";

export type ScreenBlock =
  | { kind: "title"; text: string }
  | { kind: "text"; text: string }
  | { kind: "facts"; items: { label: string; value: string }[] }
  | { kind: "list"; items: string[]; numbered: boolean }
  | { kind: "card"; title: string; blocks: ScreenBlock[] }
  | { kind: "meter"; label: string; value: number; max: number }
  | { kind: "link"; label: string; url: string }
  | { kind: "divider" };

/** One question of a form, as the app asks it. */
export interface ScreenAsk {
  question: string;
  kind: FieldKind;
  options?: string[];
  hint?: string;
  step: number;
  total: number;
  optional: boolean;
  canGoBack: boolean;
}

const str = (v: unknown) => (v === null || v === undefined ? "" : String(v)).trim();

function walk(value: unknown, out: ScreenBlock[]): void {
  if (value === null || value === undefined || value === false) return;
  if (Array.isArray(value)) {
    for (const v of value) walk(v, out);
    return;
  }
  if (typeof value === "string" || typeof value === "number") {
    const text = str(value);
    if (text) out.push({ kind: "text", text });
    return;
  }
  if (!isElementNode(value)) return;
  const p = value.props as Record<string, unknown>;
  switch (value.typeName) {
    case "Sms":
      walk(p.children, out);
      return;
    case "Title":
      if (str(p.text)) out.push({ kind: "title", text: str(p.text) });
      return;
    case "Text":
      if (str(p.text)) out.push({ kind: "text", text: str(p.text) });
      return;
    case "Fact":
      addFact(out, p);
      return;
    case "Facts":
      for (const f of Array.isArray(p.items) ? p.items : []) if (isElementNode(f)) addFact(out, f.props as Record<string, unknown>);
      return;
    case "List": {
      const items = (Array.isArray(p.items) ? p.items : []).map(str).filter(Boolean);
      if (items.length) out.push({ kind: "list", items, numbered: p.style === "numbered" });
      return;
    }
    case "Card": {
      const blocks: ScreenBlock[] = [];
      walk(p.children, blocks);
      if (str(p.title) || blocks.length) out.push({ kind: "card", title: str(p.title), blocks });
      return;
    }
    case "Meter": {
      const max = Math.max(1, Number(p.max) || 1);
      const v = Math.min(max, Math.max(0, Number(p.value) || 0));
      out.push({ kind: "meter", label: str(p.label), value: v, max });
      return;
    }
    case "Link":
      if (str(p.url)) out.push({ kind: "link", label: str(p.label) || str(p.url), url: str(p.url) });
      return;
    case "Divider":
      out.push({ kind: "divider" });
      return;
    default:
      // Choices, Confirm and Form are the screen's interaction, drawn by the app as buttons.
      return;
  }
}

/** Facts in a row join one group, so a card of three Facts is one two-column table. */
function addFact(out: ScreenBlock[], p: Record<string, unknown>): void {
  const value = str(p.value);
  if (!value) return;
  const item = { label: str(p.label), value };
  const last = out.at(-1);
  if (last?.kind === "facts") last.items.push(item);
  else out.push({ kind: "facts", items: [item] });
}

export function toScreen(root: ElementNode | null): ScreenBlock[] {
  const out: ScreenBlock[] = [];
  walk(root, out);
  return out;
}
