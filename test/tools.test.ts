import { describe, expect, it } from "vitest";
import { defaultTools, type Fetch } from "../src/tools";

/** A fetch that answers from a table of URL prefixes and remembers what it was asked. */
function fakeFetch(table: Record<string, unknown>) {
  const asked: { url: string; init?: RequestInit }[] = [];
  const fetch: Fetch = async (url, init) => {
    asked.push({ url: String(url), init });
    const hit = Object.keys(table).find((k) => String(url).startsWith(k));
    if (!hit) return new Response("not found", { status: 404 });
    return new Response(JSON.stringify(table[hit]), { status: 200, headers: { "content-type": "application/json" } });
  };
  return { fetch, asked };
}

const GEO = { results: [{ name: "Bengaluru", admin1: "Karnataka", country: "India", latitude: 12.97, longitude: 77.59, timezone: "Asia/Kolkata" }] };
const FORECAST = {
  current: { temperature_2m: 24.6, weather_code: 3, wind_speed_10m: 9 },
  daily: {
    time: ["2026-12-19", "2026-12-20"],
    weather_code: [3, 61],
    temperature_2m_max: [28.1, 26.4],
    temperature_2m_min: [17.2, 18],
    precipitation_probability_max: [10, 70],
  },
};

describe("the tools the model can use", () => {
  it("offers search only when there is a search key", () => {
    const names = (t: ReturnType<typeof defaultTools>) => t.definitions().map((d) => d.function.name).sort();
    expect(names(defaultTools({ fetch: fakeFetch({}).fetch }))).toEqual(["today", "weather"]);
    expect(names(defaultTools({ fetch: fakeFetch({}).fetch, tavilyKey: "k" }))).toEqual(["search_web", "today", "weather"]);
  });

  it("finds the place, then reads today's and tomorrow's weather there", async () => {
    const { fetch, asked } = fakeFetch({
      "https://geocoding-api.open-meteo.com/v1/search": GEO,
      "https://api.open-meteo.com/v1/forecast": FORECAST,
    });
    const tools = defaultTools({ fetch });
    const got = await tools.run("weather", { place: "Bengaluru" });
    expect(asked[0]!.url).toContain("name=Bengaluru");
    expect(asked[1]!.url).toContain("latitude=12.97");
    expect(got.label).toBe("Weather in Bengaluru");
    expect(got.text).toContain("Bengaluru, Karnataka, India");
    expect(got.text).toContain("2026-12-20: rain, 18 to 26°C, 70% chance of rain");
  });

  it("says so when it cannot find the place", async () => {
    const tools = defaultTools({ fetch: fakeFetch({ "https://geocoding-api.open-meteo.com/v1/search": { results: [] } }).fetch });
    const got = await tools.run("weather", { place: "Nowhereville" });
    expect(got.text).toBe('No place called "Nowhereville" was found.');
  });

  it("searches the web with the key and hands back the answer and the sources", async () => {
    const { fetch, asked } = fakeFetch({
      "https://api.tavily.com/search": {
        answer: "The Shatabdi leaves at 6:00.",
        results: [{ title: "Train 12007", url: "https://example.org/12007", content: "Departs Chennai 06:00" }],
      },
    });
    const tools = defaultTools({ fetch, tavilyKey: "secret" });
    const got = await tools.run("search_web", { query: "Shatabdi Chennai Mysuru time" });
    expect(asked[0]!.init?.method).toBe("POST");
    expect(new Headers(asked[0]!.init?.headers).get("authorization")).toBe("Bearer secret");
    expect(JSON.parse(String(asked[0]!.init?.body))).toMatchObject({ query: "Shatabdi Chennai Mysuru time", include_answer: true });
    expect(got.label).toBe("Searched: Shatabdi Chennai Mysuru time");
    expect(got.text).toContain("The Shatabdi leaves at 6:00.");
    expect(got.text).toContain("Train 12007 (https://example.org/12007): Departs Chennai 06:00");
  });

  it("tells the model the date and time in India", async () => {
    const tools = defaultTools({ fetch: fakeFetch({}).fetch, now: () => Date.UTC(2026, 11, 19, 6, 0) });
    const got = await tools.run("today", {});
    expect(got.text).toBe("Saturday, 19 December 2026, 11:30 am (India time)");
  });

  it("tells the model the date and time where the person is, when their phone says", async () => {
    const tools = defaultTools({ fetch: fakeFetch({}).fetch, now: () => Date.UTC(2026, 11, 19, 6, 0) });
    expect((await tools.run("today", {}, undefined, { timeZone: "Europe/London" })).text).toBe("Saturday, 19 December 2026, 6:00 am (London time)");
    expect((await tools.run("today", {}, undefined, { timeZone: "America/New_York" })).text).toBe("Saturday, 19 December 2026, 1:00 am (New York time)");
    expect((await tools.run("today", {}, undefined, { timeZone: "Not/AZone" })).text).toBe("Saturday, 19 December 2026, 11:30 am (India time)");
  });

  it("turns a failure or an unknown tool into words the model can act on", async () => {
    const tools = defaultTools({ fetch: async () => { throw new Error("offline"); } });
    expect((await tools.run("weather", { place: "Pune" })).text).toBe("The weather lookup failed. Answer without it and say so.");
    expect((await tools.run("launch_rocket", {})).text).toBe("There is no tool called launch_rocket.");
  });
});
