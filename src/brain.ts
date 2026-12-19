/**
 * What writes the screens. In live use that is a model on Nebius Token Factory; in the sample it is a recorded
 * conversation; in tests it is a fake. All three answer the same question: given the conversation and what the
 * person just did, what is the next screen, in OpenUI Lang?
 */
import OpenAI from "openai";
import type { ChatTurn } from "./session";
import type { Channel } from "./style";

/** What the person just did, read against the screen on their phone. */
export type Turn =
  | { kind: "start"; text: string }
  | { kind: "pick"; n: number; label: string; message: string; context?: unknown }
  | { kind: "confirm"; yes: boolean; question: string; message: string }
  | { kind: "form"; title?: string; values: Record<string, string | number | boolean | null> }
  | { kind: "text"; text: string };

export interface BrainRequest {
  system: string;
  history: ChatTurn[];
  turn: Turn;
  /** The turn written out for the model. */
  prompt: string;
  channel: Channel;
  /** The session's scratch space. */
  memo: Record<string, unknown>;
  signal?: AbortSignal;
}

export interface BrainReply {
  text: string;
  /** Something to tell the person beside the screen, such as a sample that only knows its own path. */
  note?: string;
}

export interface Brain {
  readonly name: string;
  /** False for a recording: it cannot be asked to try again. */
  readonly live: boolean;
  write(req: BrainRequest): Promise<BrainReply>;
}

const CHANNEL_WORDS: Record<Channel, string> = {
  sms: "a plain text message (SMS)",
  web: "the Lazy AI app",
  whatsapp: "WhatsApp",
  telegram: "Telegram",
};

/** The turn as the model reads it. */
export function describeTurn(turn: Turn, channel: Channel, locale?: string): string {
  const said = turnWords(turn, `(via ${CHANNEL_WORDS[channel]})`);
  const lang = languageName(locale);
  return lang ? `${said}\nThe person reads ${lang}. Write everything in ${lang}, button labels and Field hints included.` : said;
}

/** "hi" is Hindi, "kn-IN" is Kannada; undefined for English or anything unreadable. */
export function languageName(locale?: string): string | undefined {
  if (!locale) return undefined;
  try {
    const base = new Intl.Locale(locale).language;
    if (base === "en") return undefined;
    return new Intl.DisplayNames(["en"], { type: "language" }).of(base) ?? undefined;
  } catch {
    return undefined;
  }
}

function turnWords(turn: Turn, via: string): string {
  switch (turn.kind) {
    case "start":
      return `A new conversation ${via}. Their first text: ${JSON.stringify(turn.text)}`;
    case "pick": {
      const ctx = turn.context === undefined ? "" : ` Context: ${JSON.stringify(turn.context)}`;
      const message = turn.message !== turn.label ? ` Message: ${JSON.stringify(turn.message)}.` : "";
      return `They replied ${turn.n}, picking ${JSON.stringify(turn.label)}.${message}${ctx}`;
    }
    case "confirm":
      return `They replied ${turn.yes ? "YES" : "NO"} to ${JSON.stringify(turn.question)}.`;
    case "form": {
      const lines = Object.entries(turn.values).map(([k, v]) => `${k} = ${v === null ? "(skipped)" : JSON.stringify(v)}`);
      return `They filled in the form${turn.title ? ` ${JSON.stringify(turn.title)}` : ""}:\n${lines.join("\n")}`;
    }
    case "text":
      return `They texted: ${JSON.stringify(turn.text)}`;
  }
}

// ── Nebius Token Factory ───────────────────────────────────────────────────────────────────────────────

export const NEBIUS_BASE_URL = "https://api.tokenfactory.nebius.com/v1/";
export const DEFAULT_MODEL = "deepseek-ai/DeepSeek-V4.1-Flash-1017";

export interface ChatClient {
  chat: {
    completions: {
      create(body: Record<string, unknown>, options?: { signal?: AbortSignal }): Promise<{
        choices: { message?: { content?: string | null } }[];
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      }>;
    };
  };
}

export interface NebiusOptions {
  apiKey?: string;
  model?: string;
  baseURL?: string;
  timeoutMs?: number;
  /** A reasoning model spends tokens thinking first: below about 1500 it can run out before it answers. */
  maxTokens?: number;
  /** For tests: a stand-in for the OpenAI client. */
  client?: ChatClient;
  log?: (line: string) => void;
}

export class NebiusBrain implements Brain {
  readonly name = "nebius";
  readonly live = true;
  readonly model: string;
  private readonly client: ChatClient;
  private readonly maxTokens: number;
  private readonly log?: (line: string) => void;

  constructor(opts: NebiusOptions) {
    this.model = opts.model || DEFAULT_MODEL;
    this.maxTokens = Math.max(1500, opts.maxTokens ?? 2500);
    this.log = opts.log;
    this.client =
      opts.client ??
      (new OpenAI({
        apiKey: opts.apiKey,
        baseURL: opts.baseURL ?? NEBIUS_BASE_URL,
        timeout: opts.timeoutMs ?? 40_000,
        maxRetries: 1,
      }) as unknown as ChatClient);
  }

  async write(req: BrainRequest): Promise<BrainReply> {
    const t0 = performance.now();
    const res = await this.client.chat.completions.create(
      {
        model: this.model,
        temperature: 0.3,
        max_tokens: this.maxTokens,
        messages: [{ role: "system", content: req.system }, ...req.history, { role: "user", content: req.prompt }],
      },
      { signal: req.signal },
    );
    const text = res.choices[0]?.message?.content ?? "";
    const u = res.usage;
    this.log?.(`model ${Math.round(performance.now() - t0)}ms in=${u?.prompt_tokens ?? "?"} out=${u?.completion_tokens ?? "?"}`);
    return { text };
  }
}
