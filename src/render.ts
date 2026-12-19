/**
 * The SMS renderer: OpenUI Lang in, text messages out.
 *
 * The model's answer is parsed by OpenUI's own parser against Lazy AI's library, its expressions (the @Money and
 * @Percent sums, the actions on each choice) are evaluated by OpenUI's evaluator, and then each component draws
 * itself as lines of text. Whatever can be replied to (numbered choices, a yes or no, a form) is collected so the
 * next text can be read against it.
 */
import { createParser, evaluateRoot, isElementNode, type ElementNode, type ParseResult } from "@openuidev/lang-core";
import { library, ROOT, type Block, type ChoiceItem, type DrawContext, type Draw, type Interaction } from "./library";
import { styleFor, type Channel, type Style } from "./style";
import { splitMessage } from "./sms";
import { toScreen, type ScreenBlock } from "./screen";

const schema = library.toJSONSchema() as { functions?: Record<string, object>; actions?: Record<string, object> };
const parser = createParser(schema as Parameters<typeof createParser>[0], ROOT);

const functions = Object.fromEntries(
  Object.entries(library.functions).map(([name, def]) => [name, { ...schema.functions?.[name], fn: (def as { fn: unknown }).fn }]),
);

export interface Rendered {
  /** The whole screen as one text, before it is cut to the channel's length. */
  text: string;
  /** The texts to send, in order. */
  messages: string[];
  interaction: Interaction;
  /** True when OpenUI parsed it with no errors. */
  valid: boolean;
  /** True when there was something to show. */
  drawn: boolean;
  errors: string[];
  /** The OpenUI Lang that was drawn, cleaned of anything wrapped around it. */
  source: string;
  /** The same tree as app screen blocks; absent when nothing could be drawn. */
  screen?: ScreenBlock[];
}

/**
 * Takes what a model wrote down to the OpenUI Lang: drops reasoning it printed, code fences, and any chatter
 * before the first statement.
 */
export function cleanSource(text: string): string {
  let t = text.replace(/<think>[\s\S]*?(<\/think>|$)/gi, "");
  t = t.replace(/^```[a-z-]*\s*$/gim, "").replace(/```/g, "");
  const start = t.search(/^\s*root\s*=/m);
  if (start > 0) t = t.slice(start);
  return t.trim();
}

export function parseSource(source: string): ParseResult {
  return parser.parse(source);
}

function evaluate(result: ParseResult): { root: ElementNode | null; errors: string[] } {
  const errors: string[] = [];
  // OpenUI files what goes wrong while evaluating a prop (a sum given text, say) here, not through reportError.
  const runtime: { message: string }[] = [];
  const root = evaluateRoot(result, {
    errors: runtime as never,
    ctx: {
      getState: () => undefined,
      resolveRef: () => undefined,
      functions: functions as never,
      actions: schema.actions as never,
      reportError: (m: string) => errors.push(m),
    },
    library: library as never,
    store: null,
  });
  return { root, errors: [...runtime.map((e) => e.message), ...errors] };
}

function joinBlocks(blocks: Block[]): string {
  let out = "";
  blocks.forEach((b, i) => {
    if (!b.text) return;
    if (out) out += blocks[i - 1]?.tight ? "\n" : "\n\n";
    out += b.text;
  });
  return out;
}

function describeError(e: unknown): string {
  const err = e as { message?: string; code?: string };
  return err?.message ?? err?.code ?? String(e);
}

/** Draws an evaluated tree with a channel's style. */
export function drawTree(root: ElementNode | null, style: Style): { text: string; interaction: Interaction } {
  const interaction: Interaction = { choices: [] };
  const ctx: DrawContext = {
    style,
    interaction,
    draw(value) {
      if (value === null || value === undefined || value === false) return [];
      if (Array.isArray(value)) return value.flatMap((v) => ctx.draw(v));
      if (typeof value === "string" || typeof value === "number") {
        const s = String(value).trim();
        return s ? [{ text: style.text(s) }] : [];
      }
      if (!isElementNode(value)) return [];
      const def = library.components[value.typeName];
      if (!def) return [];
      const draw = def.component as Draw<Record<string, unknown>>;
      try {
        const out = draw(value.props, ctx);
        if (!out) return [];
        return Array.isArray(out) ? out : [out];
      } catch {
        return [];
      }
    },
    lines(value) {
      return ctx
        .draw(value)
        .flatMap((b) => b.text.split("\n"))
        .filter((l) => l.trim());
    },
    addChoice(label, does) {
      const n = interaction.choices.length + 1;
      interaction.choices.push({ n, label, does } as ChoiceItem);
      return n;
    },
    setConfirm(confirm) {
      interaction.confirm ??= confirm;
    },
    setForm(form) {
      interaction.form ??= form;
    },
  };
  return { text: joinBlocks(ctx.draw(root)), interaction };
}

/** OpenUI Lang to a channel's texts. Never throws: a broken answer comes back with drawn false and its errors. */
export function render(raw: string, channel: Channel): Rendered {
  const style = styleFor(channel);
  const source = cleanSource(raw);
  let result: ParseResult;
  try {
    result = parseSource(source);
  } catch (e) {
    return { text: "", messages: [], interaction: { choices: [] }, valid: false, drawn: false, errors: [describeError(e)], source };
  }
  const errors = result.meta.errors.map(describeError);
  if (result.meta.incomplete) errors.push("The answer was cut off before it finished.");
  if (result.meta.unresolved.length) errors.push(`Never defined: ${result.meta.unresolved.join(", ")}`);
  const evaluated = result.root ? evaluate(result) : { root: null, errors: [] };
  const root = evaluated.root;
  errors.push(...evaluated.errors);
  if (!root) errors.push("No root = Sms(...) statement.");
  const { text: drawnText, interaction } = drawTree(root, style);
  const text = style.finish(drawnText);
  const drawn = text.length > 0 || !!interaction.form;
  return {
    text,
    messages: splitMessage(text, style.fits),
    interaction,
    valid: drawn && errors.length === 0,
    drawn,
    errors,
    source,
    screen: drawn ? toScreen(root) : undefined,
  };
}
