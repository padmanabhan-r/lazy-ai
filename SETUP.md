# Setting up Lazy AI

From a fresh clone to Lazy AI on your phone. The first part needs no accounts at all.

## 1. What you need

- **Node.js 22.9 or newer.** Check with `node -v`. Get it from [nodejs.org](https://nodejs.org).
- **pnpm 10.** It comes with Node through Corepack: run `corepack enable` once.
- Git, and Chrome or Safari to open the app.

## 2. Run it with no keys

```bash
git clone https://github.com/padmanabhan-r/lazy-ai.git && cd lazy-ai
pnpm install
pnpm start
```

You should see these lines, each after the time:

```
Lazy AI is listening on http://localhost:8790
brain: the sample conversation (no NEBIUS_API_KEY)
channels: web
```

Open **http://localhost:8790/app/** and tap. With no key, Lazy AI plays a sample recorded from the live model:
pick **1** (Write a message for me), then **1** (My boss), then **1** for a message to your boss. Open **http://localhost:8790** for the landing page,
with the app in a phone and the OpenUI Lang of each screen beside it.

Run the tests:

```bash
pnpm test        # 178 tests, no network
pnpm typecheck
```

## 3. Add the live model

1. Sign in at [tokenfactory.nebius.com](https://tokenfactory.nebius.com) and create an API key (**API keys** in the
   side menu).
2. Make a file called `.env` in the project folder with this line:

   ```
   NEBIUS_API_KEY=your-key
   ```

3. Restart with `pnpm start`. The log now says:

   ```
   brain: Nebius, deepseek-ai/DeepSeek-V4.1-Flash-1017
   tools: today, weather (no TAVILY_API_KEY, so no web search); photos: google/gemma-3-27b-it
   ```

4. Open the app, tap **Type instead** and ask "Will it rain in Mumbai tomorrow?". Under the answer, the screen
   says it looked up the weather in Mumbai.

The same key reads photos. The screen writer costs about $0.30 per million tokens in and $1.20 out, so a screen
costs about a tenth of a cent. The photo reader costs $0.10 in and $0.30 out. `MODEL_CALLS_PER_DAY` caps the whole
server (default 1500).

## 4. Add web search (optional)

1. Sign in at [app.tavily.com](https://app.tavily.com) and copy your API key from the overview page. The free plan
   has 1,000 searches a month.
2. Add `TAVILY_API_KEY=your-key` to `.env` and restart. The `tools:` line now lists `search_web`.
3. Ask "What time does the Shatabdi from Chennai to Mysuru leave?". The screen names what it searched.

Weather comes from [Open-Meteo](https://open-meteo.com), which needs no key.

## 5. Put it on your phone

The microphone and installing the app need an **https** address (`localhost` counts, a home network address does
not). Either:

- **Deploy it.** The `Dockerfile` runs it on port 8790 on any container host. On Railway: create a project from this
  repository, add `NEBIUS_API_KEY` (and `TAVILY_API_KEY`) under **Variables**, and open **Settings → Networking →
  Generate Domain**. The `Dockerfile` already sets `HOST=0.0.0.0` and `TRUST_PROXY=1`.
- **Or open a tunnel** from your computer while `pnpm start` runs:

  ```bash
  cloudflared tunnel --url http://localhost:8790   # brew install cloudflared
  # or: ngrok http 8790
  ```

Open `https://your-address/app/` on the phone. In Chrome on Android, the menu offers **Install app**. In Safari on
iPhone, tap **Share → Add to Home Screen**. Lazy AI then opens full screen from its own icon.

## 6. Record your own sample (optional)

`pnpm record` plays the sample's taps through the live model and saves what it writes to `recordings/`. Set
`REPLAY_FILE=recordings/tape-....json` in `.env` to play that instead of `tapes/sample.json`.

## What each setting does

| Setting | What it does |
|---|---|
| `NEBIUS_API_KEY` | The live model and photo reading. Without it, the sample plays |
| `TAVILY_API_KEY` | Web search. Without it, the model still has the date and the weather |
| `PHOTOS` | `0` turns photo reading off |
| `PHOTO_MODEL` | The photo reader (default `google/gemma-3-27b-it`) |
| `AI_MODEL`, `AI_MAX_TOKENS` | The screen writer (default `deepseek-ai/DeepSeek-V4.1-Flash-1017`) and its answer budget (default 2500) |
| `MODEL_CALLS_PER_DAY` | Model calls for the whole server, per UTC day (default 1500) |
| `LIMIT_PER_MINUTE`, `LIMIT_PER_HOUR`, `LIMIT_PER_DAY` | Turns each person may take (defaults 12, 40, 150) |
| `PORT`, `HOST` | Where the server listens (default `127.0.0.1:8790`; use `HOST=0.0.0.0` on a host) |
| `TRUST_PROXY` | `1` behind a host's proxy or a tunnel |
| `REPLAY_FILE` | A recorded sample to play instead of `tapes/sample.json` |
| `LOG_SALT` | Salt for the one-way tags in the logs (random on each start if unset) |
| `PUBLIC_URL`, `TWILIO_*`, `TELEGRAM_*`, `PUBLIC_SMS_NUMBER`, `PUBLIC_WHATSAPP_*`, `PUBLIC_TELEGRAM_BOT`, `SMS_MAX_SEGMENTS` | Text-message channels the server also has, off unless set. Each is read in `src/server.ts` and `src/channels/` |

## When something goes wrong

| What you see | What to do |
|---|---|
| `pnpm: command not found` | Run `corepack enable`, then open a new terminal |
| `bad option: --env-file-if-exists` | Your Node is older than 22.9. Update it |
| Port 8790 is in use | `PORT=8791 pnpm start` (Windows PowerShell: `$env:PORT=8791; pnpm start`) |
| The log still says "the sample conversation" | `NEBIUS_API_KEY` is not in `.env`, or the server wasn't restarted |
| "Lazy AI couldn't reach its brain just now" | The Nebius key is wrong or out of credit. The server log shows the error |
| The log says "no web search" | `TAVILY_API_KEY` is missing from `.env` |
| No **Say it** or **Install app** on the phone | The page isn't on https. Use a deployed address or a tunnel |
| No **Show a photo** | There is no `NEBIUS_API_KEY`, or `PHOTOS=0` is set |
| **Say it** is missing in one browser | That browser has no speech recognition. Chrome and Safari do |
| **Read it to me** is missing | The phone has no voice for the chosen language. Add one in the phone's settings |
| "That's a lot at once" | The per-person limit. Wait, or raise `LIMIT_PER_MINUTE` |
| "Lazy AI has used up today's thinking" | `MODEL_CALLS_PER_DAY` is used up. It resets at midnight UTC |
