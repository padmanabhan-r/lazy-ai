# Devlog

- **Project:** Lazy AI
- **Event:** Burn The Chat, the OpenUI buildathon
- **What it does:** AI for people too lazy to prompt: every answer is an app screen the AI writes in OpenUI Lang, with big numbered choices to tap, so you never have to write a prompt.
- **Problem:** A chat box asks you to know what to type. Many people who would gain the most from AI never get past that empty box.
- **Status:** submitted to Burn The Chat on 19 December 2026; in review
- **Live app:** https://lazy-ai-production-e4afb6f0.up.railway.app
- **Demo:** https://youtu.be/wf_CIvLdPiQ (1:20)
- **Repo:** https://github.com/padmanabhan-r/lazy-ai
- **Stack:** TypeScript, Node 22, Fastify 5, Zod 4, plain HTML, CSS and JavaScript for the app (an installable PWA) and the landing page
- **Hosting:** Railway, from the repository's `Dockerfile`
- **Auth:** none
- **External services:** Nebius Token Factory, Tavily (web search), Open-Meteo (weather). Twilio and Telegram code is kept but off unless configured
- **AI models (product):** `deepseek-ai/DeepSeek-V4.1-Flash-1017` on Nebius Token Factory writes each screen in OpenUI Lang and calls the tools; `google/gemma-3-27b-it` on Nebius reads photos
- **Track:** Application
- **OpenUI packages used:** `@openuidev/lang-core` 1.3.0 (`createLibrary`, `defineComponent`, `defineFunction`, `defineAction`, `createParser`, `evaluateRoot`, `generateSystemPrompt`)
- **Model (Nebius):** `deepseek-ai/DeepSeek-V4.1-Flash-1017`, temperature 0.3, 2500 tokens by default
- **Credits spent:** under $0.10 of Nebius usage across every logged live run (estimated from token counts); web search within Tavily's free monthly searches
- **Started:** 2026-12-18T20:00:43+05:30
- **Last updated:** 2026-12-19T13:08:00+05:30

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

### 2026-12-19 - 0a8d9d5
The phone page took on a brick-phone look: a charcoal body and a green-grey screen. Stop now means stop on every
channel, and the settings and limits read their values more carefully.

### 2026-12-19 - ffe111a
Brick became Lazy AI. It opens on a home menu of everyday needs (write a message, a health worry, split a bill,
what to cook, teach me something) and never asks an open question: every screen ends in numbered choices, a yes or
no, or a one-question form. It asks in the person's language and counts money in lakhs and crores. One OpenUI Lang
answer now draws as an app screen as well as text (`src/prompt.ts`, `src/screen.ts`, `src/library.ts`).

- **Decision:** the model never invents details about the person. Where it would need a name or a symptom it
  leaves a blank like `[your name]`, found on a live run where it made up a fever.
- **Measured:** 8 of 8 live screens valid on the first scripted path, 0.73 to 1.24 s each; under $0.02 for the run.

### 2026-12-19 - 81bbc17
The app at `/app/`, installable from the browser: one screen at a time, big numbered rows, yes or no and one-step
forms with the right keyboard, type instead, start over, back, read aloud in the chosen language, copy and share.
The first run asks for one of seven languages. A service worker keeps only the app shell (`public/app/`).

- **Measured:** home, then three taps on the live model: 1.1, 1.3 and 1.9 s a screen.
- **Tests:** checked at 100%, 130% and 200% system text size with no sideways scroll.

### 2026-12-19 - e918e12
The model now calls tools itself: today's date, the weather from Open-Meteo, and a web search through Tavily, and
the screen names where its facts came from. A photo of a bill or a form is read by Gemma 3 27B and explained on a
screen. You can say it instead of typing, and try again for a fresh screen. The sample that plays with no key was
recorded from the live model, lookups included (`src/brain.ts`, `src/tools.ts`, `tapes/sample.json`).

- **Decision:** Telegram, SMS and WhatsApp are out of the pitch. The app works on any phone with a browser and
  needs no phone number or carrier registration. Their code stays, off by default.
- **Measured:** "Will it rain in Mysuru tomorrow?" looked up the weather and the date in 4.4 s. A bill photo was
  read and explained in 8.8 s end to end, with the due date counted from today. Try again: 2.9 s.

### 2026-12-19 - notes
Deployed on Railway and walked from outside. A train-times question searched the web and checked the date in 6.1 s
and named its sources; a bill photo took 10.5 s end to end.

### 2026-12-19 - 920fecc
A landing page with the live app inside a phone and, beside it, the OpenUI Lang the AI wrote for the screen you are
looking at, updated on every tap. The README and the setup guide now tell Lazy AI's story. On a phone, the first
screen offers to add Lazy AI to the home screen: Chrome's own install dialog on Android, the steps elsewhere
(`public/index.html`, `public/phone.js`, `public/app/app.js`, `README.md`, `SETUP.md`).

- **Measured:** taps in the landing page's phone wrote screens in 1.4, 2.0 and 3.0 s. A plain screen costs about
  $0.0012 (about 10 paise); one that looks something up, about $0.003.
- **Tests:** `pnpm test` ran, 178 passed. `pnpm typecheck` clean. No sideways scroll at 390, 820, 1280, 1440 and
  1600 wide, nor at 200% text.
- **Evidence:** installed from the card on an Android phone, 19 December.

### 2026-12-19 - 9ab4ad2..397bf35
The chosen language now holds on the first screen and after Start over. Details a person can guess at, like a
number of people or a tip, are asked as choices instead of typed fields, and English forms no longer carry Hindi
hints. The date tool used to answer in India time for everyone; the app now sends the phone's own time zone, so the
date, the time and anything local (places, money, weather) follow where the person is (`src/tools.ts`,
`src/brain.ts`, `src/engine.ts`, `src/channels/web.ts`, `public/app/app.js`).

- **Tests:** `pnpm test` ran, 186 passed, including a London and a New York morning and an invalid zone falling back.
  `pnpm typecheck` clean.
- **Evidence:** on the live app as a New York phone, "Weather and what to wear" answered for New York in °F, and a
  bill split came out in dollars: $84 for four with a 20% tip, $25.20 each.

### 2026-12-19 - v1.0.0
The demo video is up, and the landing page, banner and README now say "It asks, you tap." The landing page gives
the cost of a screen in cents. Released as Lazy AI 1.0.

### 2026-12-19 - submitted
Entered in Burn The Chat on the Application track, with the public repository, the demo video and the live app, and
listed on the leaderboard. The public post that confirms the entry is
https://x.com/limb404/status/2134270328096661851. The entry is in review while that post is checked.

- **Evidence:** a fresh clone of the public repository installed and started with no keys, and served the app on its
  recorded sample.

## Known limitations
- Conversations live in memory, so a restart forgets them.
- Photos are read one at a time, and a long or blurry page comes out rough.

## How to run
- `pnpm install`, `pnpm start`, open `http://localhost:8790/app/`. With no keys it plays a sample recorded from the
  live model. Add `NEBIUS_API_KEY` for the live model and `TAVILY_API_KEY` for web search; see `SETUP.md`.
