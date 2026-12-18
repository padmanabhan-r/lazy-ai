# Setting up Brick

From a fresh clone to Brick answering texts. The first part needs no accounts at all.

## 1. What you need

- **Node.js 22.9 or newer.** Check with `node -v`. Get it from [nodejs.org](https://nodejs.org).
- **pnpm 10.** It comes with Node through Corepack: run `corepack enable` once.
- Git.

## 2. Run it with no keys

```bash
git clone https://github.com/padmanabhan-r/brick.git && cd brick
pnpm install
pnpm start
```

You should see:

```
Brick is listening on http://127.0.0.1:8790
brain: the sample conversation (no NEBIUS_API_KEY)
channels: web
```

Open **http://localhost:8790**. Press **Watch the sample**, or text the phone yourself: `hi`, then `1`, then any
amount. The OpenUI Lang behind each reply shows beside the phone.

Run the tests:

```bash
pnpm test        # 125 tests, no network
pnpm typecheck
pnpm print       # the sample conversation, printed as texts
pnpm print sms --lang   # with the OpenUI Lang behind each one
```

## 3. Add the AI

1. Sign in at [tokenfactory.nebius.com](https://tokenfactory.nebius.com) and create an API key (**API keys** in the
   side menu).
2. Make your settings file:

   ```bash
   cp .env.example .env        # Windows: copy .env.example .env
   ```

3. Put the key in `.env` as `NEBIUS_API_KEY=...`. Leave `BRICK_MODEL` as it is.
4. Restart with `pnpm start`. The log now says `brain: Nebius, deepseek-ai/DeepSeek-V4.1-Flash-1017`, and the
   page's **Live model** option turns on.

The model costs about $0.30 per million tokens in and $1.20 out. A screen is a fraction of a cent.
`MODEL_CALLS_PER_DAY` caps the whole server.

Optional: `pnpm record` plays the sample's replies through the live model and saves what it writes to
`recordings/`. Set `REPLAY_FILE=recordings/tape-....json` to make that the sample.

## 4. Give it a public address

The channels below need Brick on a public **https** address. Either deploy it (the `Dockerfile` runs it on port
8790 on any container host), or tunnel to your own machine:

```bash
# Cloudflare's free tunnel (brew install cloudflared, or see developers.cloudflare.com)
cloudflared tunnel --url http://localhost:8790
# or: ngrok http 8790
```

Copy the `https://...` address it prints into `.env` as `PUBLIC_URL` (no slash at the end), set `TRUST_PROXY=1`,
and restart.

## 5. Telegram (works anywhere, no approval)

1. In Telegram, message **@BotFather**, send `/newbot`, and pick a name and a username. It replies with a token.
2. In `.env`:

   ```
   TELEGRAM_BOT_TOKEN=123456:ABC...
   TELEGRAM_WEBHOOK_SECRET=any-long-random-string
   PUBLIC_TELEGRAM_BOT=YourBrickBot
   ```

   For the secret, `openssl rand -hex 24` makes a good one.
3. Restart, then point the bot at Brick:

   ```bash
   pnpm telegram:webhook https://your-public-address
   ```

   It prints `{ ok: true, ... }` and the webhook address.
4. Open your bot in Telegram and press **Start**. The home menu arrives with reply buttons.

## 6. WhatsApp through Twilio's sandbox (minutes, no approval)

1. Sign in to [console.twilio.com](https://console.twilio.com). Go to **Messaging > Try it out > Send a WhatsApp
   message**.
2. Note the sandbox number and your join phrase (`join some-words`). Send that phrase from WhatsApp to the number.
3. Open **Sandbox settings**. Set **When a message comes in** to `https://your-public-address/twilio/whatsapp`,
   method **POST**, and save.
4. In `.env`, from the Console's home page (**Account Info**):

   ```
   TWILIO_ACCOUNT_SID=AC...
   TWILIO_AUTH_TOKEN=...
   PUBLIC_WHATSAPP_NUMBER=+1 415 523 8886
   PUBLIC_WHATSAPP_JOIN=join some-words
   ```

5. Restart and text `hi` on WhatsApp.

Each person must send the join phrase first, and the sandbox forgets them after three days. That suits a demo.

## 7. Plain texts through Twilio

Use a **new** number for Brick. Don't repoint a number another app relies on.

1. **Phone Numbers > Manage > Buy a number**, with SMS ticked.
2. Open the number. Under **Messaging configuration**, set **A message comes in** to **Webhook**,
   `https://your-public-address/twilio/sms`, **HTTP POST**, and save.
3. `TWILIO_ACCOUNT_SID` and `TWILIO_AUTH_TOKEN` in `.env` as above, and `PUBLIC_SMS_NUMBER` to show it on the page.

Carrier rules apply before texts are delivered. A US long code needs **A2P 10DLC** registration, a toll-free number
needs **toll-free verification**, and both take days. Other countries have their own rules. Twilio's console walks
you through them under **Messaging > Regulatory compliance**.

## What each setting does

| Setting | What it's for |
|---|---|
| `NEBIUS_API_KEY` | The AI. Without it, every channel answers with the sample |
| `BRICK_MODEL`, `BRICK_MAX_TOKENS` | Which model, and its answer budget (at least 1500) |
| `PUBLIC_URL` | Your https address. Twilio signatures are checked against it |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` | Turn on `/twilio/sms` and `/twilio/whatsapp`, check signatures, send slow answers |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET` | Turn on `/telegram/webhook` and check each update |
| `PUBLIC_SMS_NUMBER`, `PUBLIC_WHATSAPP_*`, `PUBLIC_TELEGRAM_BOT` | Shown on the phone page so visitors can text Brick |
| `LIMIT_PER_MINUTE`, `LIMIT_PER_HOUR`, `LIMIT_PER_DAY` | Texts each sender may send |
| `MODEL_CALLS_PER_DAY` | AI calls for the whole server, per UTC day |
| `SMS_MAX_SEGMENTS` | Longest plain text before a reply is cut into several |

## When something goes wrong

| What you see | What to do |
|---|---|
| `pnpm: command not found` | Run `corepack enable`, then open a new terminal |
| `bad option: --env-file-if-exists` | Your Node is older than 22.9. Update it |
| Port 8790 is in use | `PORT=8791 pnpm start` (Windows PowerShell: `$env:PORT=8791; pnpm start`) |
| The Live model option is greyed out | `NEBIUS_API_KEY` is not in `.env`, or the server wasn't restarted |
| Every text answers "couldn't reach its brain" | The Nebius key is wrong or out of credit. The server log shows the error |
| Twilio gets a 403 | `PUBLIC_URL` doesn't match the address Twilio posts to, character for character, `https` included |
| Twilio shows error 11200 or 11205 | The server isn't reachable from the internet. Check the tunnel is still running |
| Twilio texts never arrive in the US | The number isn't registered for A2P 10DLC or toll-free verification yet |
| Telegram stays silent | Run `pnpm telegram:webhook https://...` again and read `last error` |
| Telegram gets a 403 | `TELEGRAM_WEBHOOK_SECRET` changed since the webhook was set. Set the webhook again |
| WhatsApp stays silent | Send the join phrase again: the sandbox forgets you after three days |
| "That's a lot of texts" | The per-sender limit. Wait, or raise `LIMIT_PER_MINUTE` |
