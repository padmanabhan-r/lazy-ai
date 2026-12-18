# Devlog

- **Project:** Brick
- **Event:** Burn The Chat, the OpenUI buildathon
- **What it does:** Apps for any phone, by text message: the AI answers in OpenUI Lang, and Brick renders each screen into texts you can reply to.
- **Problem:** A phone with no apps or no data can still send texts, but a text from an AI is a paragraph, not something you can tap through.
- **Status:** working prototype
- **Live app:** not deployed
- **Demo:** not recorded
- **Repo:** private
- **Stack:** TypeScript, Node 22, Fastify 5, Zod 4, plain HTML, CSS and JavaScript for the phone page
- **Hosting:** not deployed (a `Dockerfile` is included)
- **Auth:** none
- **External services:** Nebius Token Factory, Twilio Messaging (SMS and WhatsApp), Telegram Bot API
- **AI models (product):** `deepseek-ai/DeepSeek-V4.1-Flash-1017` on Nebius Token Factory, writes each screen in OpenUI Lang
- **Track:** Wildcard
- **OpenUI packages used:** `@openuidev/lang-core` 1.3.0 (`createLibrary`, `defineComponent`, `defineFunction`, `defineAction`, `createParser`, `evaluateRoot`, `generateSystemPrompt`)
- **Model (Nebius):** `deepseek-ai/DeepSeek-V4.1-Flash-1017`, temperature 0.3, 2500 tokens by default
- **Credits spent:** not documented yet
- **Started:** 2026-12-18T20:00:43+05:30
- **Last updated:** 2026-12-18T21:23:00+05:30

## Log

### 2026-12-18 - 27f4ca7
Brick's component library for text messages: titles, text, facts, lists, cards, dividers, meters, links, numbered
choices, yes or no questions and forms, each drawing itself as plain text. OpenUI's own parser and evaluator read
the screen, and `@Money` and `@Percent` do the sums as it is drawn. Long replies are cut into numbered texts that stay
in the GSM alphabet (`src/library.ts`, `src/render.ts`, `src/sms.ts`, `src/style.ts`).

- **Decision:** the renderer does the arithmetic, not the model. The model writes how to work out an amount, and
  OpenUI evaluates it, so the numbers are exact.
- **Decision:** curly quotes, long dashes and emoji are swapped for plain characters, so a text costs 160
  characters a segment instead of 70.

### 2026-12-18 - 177d3ed
Replies are read against the screen on the phone: `2`, `two`, `the second one`, `yep` or the words of a label
press a choice. Forms ask one question per text and check each answer before the model sees them all at once.
Each sender keeps a short conversation in memory, with rate limits and a daily cap on AI calls, and is logged only
as a one-way tag. The Nebius client and a sample conversation that plays with no key arrived here too
(`src/engine.ts`, `src/reply.ts`, `src/form.ts`, `src/brain.ts`, `src/tape.ts`).

- **Decision:** three form questions cost one AI call, not three.
- **Decision:** a number that isn't on the screen is answered by Brick itself, with no AI call.

### 2026-12-18 - 34dc3d4
SMS and WhatsApp through Twilio, with TwiML replies, or a follow-up through Twilio's API when the model is slower
than the webhook will wait. Telegram shows choices as real reply buttons. Twilio signatures and the Telegram secret
are checked on every webhook (`src/channels/twilio.ts`, `src/channels/telegram.ts`, `src/app.ts`).

### 2026-12-18 - 7451314
A phone in the browser, so anyone can try Brick without one. The page texts the same engine, plays the sample or
the live model, and shows the OpenUI Lang behind each reply beside the texts it became. A setup guide goes from a
fresh clone to a live Telegram bot, and a test checks that the README's OpenUI Lang renders to exactly the text
shown beside it (`public/`, `src/channels/web.ts`, `SETUP.md`, `test/readme.test.ts`).

### 2026-12-18 - bca7c79
A new README with a banner, screenshots of the sample on the phone page, a measured-runs table and the tech part by
part, plus the MIT license. The setup guide now starts from `git clone`.

- **Fixed:** the README test took the first closing table tag in the file, so any table above the OpenUI Lang
  example broke it. It now looks for the closing tag after the example's own table.
- **Measured:** the sample's 17-reply script posted to `POST /api/phone` on a local server: 15 screens of OpenUI
  Lang, all parsed with no errors; 2 replies answered by the form with no AI call; 17 texts, 21 SMS segments, all
  GSM-7; at most 2 segments a reply; at most 3 ms round trip.
- **Tests:** `pnpm test` ran, 125 passed in 10 files. `pnpm typecheck` clean.

## Known limitations
- Conversations live in memory, so a restart forgets them.
- A US number needs A2P 10DLC registration or toll-free verification before carriers deliver its texts.

## How to run
- `pnpm install`, `pnpm start`, open `http://localhost:8790` and press **Watch the sample**. No keys needed. See
  `SETUP.md` for the AI and the phone channels.
