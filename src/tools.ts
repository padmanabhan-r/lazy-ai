/**
 * What the model can look up before it writes a screen, the way a chat AI does: today's date, the weather anywhere,
 * and the web (when there is a search key). Each tool answers in plain words the model reads, and a short label the
 * app shows so the person can see where a fact came from.
 */

export type Fetch = (url: string | URL, init?: RequestInit) => Promise<Response>;

export interface ToolDefinition {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
}

export interface ToolResult {
  /** What the app shows: "Weather in Pune". */
  label: string;
  /** What the model reads. */
  text: string;
}

export interface ToolBox {
  definitions(): ToolDefinition[];
  run(name: string, args: Record<string, unknown>, signal?: AbortSignal): Promise<ToolResult>;
}

export interface ToolOptions {
  fetch?: Fetch;
  /** Turns on web search. */
  tavilyKey?: string;
  now?: () => number;
}

interface Tool {
  definition: ToolDefinition;
  run(args: Record<string, unknown>, signal?: AbortSignal): Promise<ToolResult>;
  /** What the model is told when the tool fails. */
  failed: string;
}

const define = (name: string, description: string, properties: Record<string, unknown> = {}, required: string[] = []): ToolDefinition => ({
  type: "function",
  function: { name, description, parameters: { type: "object", properties, required } },
});

/** WMO weather codes, as Open-Meteo reports them, in a word or two. */
function weatherWords(code: number): string {
  if (code === 0) return "clear sky";
  if (code <= 2) return "partly cloudy";
  if (code === 3) return "cloudy";
  if (code <= 48) return "fog";
  if (code <= 57) return "drizzle";
  if (code <= 67) return "rain";
  if (code <= 77) return "snow";
  if (code <= 82) return "rain showers";
  if (code <= 86) return "snow showers";
  return "thunderstorm";
}

const str = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export function defaultTools(opts: ToolOptions = {}): ToolBox {
  const fetch = opts.fetch ?? globalThis.fetch;
  const now = opts.now ?? Date.now;
  const json = async (url: string, init?: RequestInit) => {
    const res = await fetch(url, { ...init, signal: init?.signal ?? AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`${res.status} from ${new URL(url).host}`);
    return res.json() as Promise<any>;
  };

  const tools: Tool[] = [
    {
      definition: define("today", "The date, weekday and time now in India. Use it for anything about today, tomorrow, ages, deadlines or how long until something."),
      failed: "The date lookup failed.",
      run: async () => {
        const d = new Date(now());
        const date = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(d);
        const time = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit", hour12: true }).format(d);
        return { label: "Today's date", text: `${date}, ${time} (India time)` };
      },
    },
    {
      definition: define(
        "weather",
        "The weather now and for the next days in a city, town or village. Use it whenever the person asks about weather, rain, heat or what to wear.",
        { place: { type: "string", description: "The place, e.g. Bengaluru or Mysuru, Karnataka" } },
        ["place"],
      ),
      failed: "The weather lookup failed. Answer without it and say so.",
      run: async (args, signal) => {
        const place = str(args.place, 80);
        if (!place) return { label: "Weather", text: "Say which place." };
        const geo = await json(`https://geocoding-api.open-meteo.com/v1/search?count=1&language=en&name=${encodeURIComponent(place)}`, { signal });
        const p = geo.results?.[0];
        if (!p) return { label: `Weather in ${place}`, text: `No place called "${place}" was found.` };
        const q = new URLSearchParams({
          latitude: String(p.latitude),
          longitude: String(p.longitude),
          timezone: p.timezone ?? "auto",
          forecast_days: "3",
          current: "temperature_2m,weather_code,wind_speed_10m",
          daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
        });
        const f = await json(`https://api.open-meteo.com/v1/forecast?${q}`, { signal });
        const where = [p.name, p.admin1, p.country].filter(Boolean).join(", ");
        const lines = [`${where}. Now: ${weatherWords(f.current.weather_code)}, ${Math.round(f.current.temperature_2m)}°C, wind ${Math.round(f.current.wind_speed_10m)} km/h.`];
        f.daily.time.forEach((day: string, i: number) => {
          const lo = Math.round(f.daily.temperature_2m_min[i]);
          const hi = Math.round(f.daily.temperature_2m_max[i]);
          lines.push(`${day}: ${weatherWords(f.daily.weather_code[i])}, ${lo} to ${hi}°C, ${f.daily.precipitation_probability_max[i] ?? 0}% chance of rain`);
        });
        return { label: `Weather in ${p.name}`, text: lines.join("\n") };
      },
    },
  ];

  if (opts.tavilyKey) {
    const key = opts.tavilyKey;
    tools.push({
      definition: define(
        "search_web",
        "Search the web for anything current or local: prices, train and bus times, news, opening hours, rules and schemes, results, anything you are not sure of.",
        { query: { type: "string", description: "What to search for, in English, with the place if it matters" } },
        ["query"],
      ),
      failed: "The web search failed. Answer without it and say so.",
      run: async (args, signal) => {
        const query = str(args.query);
        if (!query) return { label: "Search", text: "Say what to search for." };
        const r = await json("https://api.tavily.com/search", {
          method: "POST",
          signal,
          headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
          body: JSON.stringify({ query, max_results: 5, include_answer: true, search_depth: "basic" }),
        });
        const lines = [r.answer ? `Answer: ${r.answer}` : "", ...(r.results ?? []).slice(0, 5).map((x: any) => `- ${x.title} (${x.url}): ${str(x.content, 400)}`)];
        return { label: `Searched: ${query}`, text: lines.filter(Boolean).join("\n") || "Nothing found." };
      },
    });
  }

  return {
    definitions: () => tools.map((t) => t.definition),
    async run(name, args, signal) {
      const tool = tools.find((t) => t.definition.function.name === name);
      if (!tool) return { label: name, text: `There is no tool called ${name}.` };
      try {
        return await tool.run(args ?? {}, signal);
      } catch {
        return { label: name, text: tool.failed };
      }
    },
  };
}
