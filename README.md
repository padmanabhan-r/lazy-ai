<div align="center">

<img src="assets/banner.jpg" width="100%" alt="Lazy AI: AI for people too lazy to prompt. It asks, you tap. On the left, the headline. In the middle, the OpenUI Lang the AI wrote for a 'What can I cook?' screen. On the right, a phone showing that screen with big numbered choices." />

# Lazy AI

**AI for people too lazy to prompt. It asks, you tap.**

[![Watch the demo](https://img.shields.io/badge/Watch_the_demo-1:20-c8281c?style=for-the-badge&logo=youtube&logoColor=white)](https://youtu.be/wf_CIvLdPiQ)
[![Open the app](https://img.shields.io/badge/Open_the_app-live-f9c80e?style=for-the-badge&logo=googlechrome&logoColor=0b0b0b)](https://lazy-ai-production-e4afb6f0.up.railway.app/app/)
[![See the OpenUI](https://img.shields.io/badge/See_the_OpenUI-landing_page-0b0b0b?style=for-the-badge&logo=htmx&logoColor=white)](https://lazy-ai-production-e4afb6f0.up.railway.app/)
[![Set up and run](https://img.shields.io/badge/Set_up_and_run-SETUP.md-474744?style=for-the-badge&logo=gnubash&logoColor=white)](SETUP.md)
[![Build log](https://img.shields.io/badge/Build_log-devlog.md-d6d6d0?style=for-the-badge&logo=readthedocs&logoColor=0b0b0b)](devlog.md)

[![Burn The Chat](https://img.shields.io/badge/Burn_The_Chat-OpenUI_buildathon-f9c80e?style=flat-square&labelColor=0b0b0b)](https://www.burnthechat.com/)
![Renders](https://img.shields.io/badge/renders-OpenUI_Lang-f7f7f7?style=flat-square&labelColor=0b0b0b)
![Installs](https://img.shields.io/badge/installs_as-a_PWA-d6d6d0?style=flat-square&labelColor=0b0b0b)
![Languages](https://img.shields.io/badge/languages-7_Indian-d6d6d0?style=flat-square&labelColor=0b0b0b)
![Tests](https://img.shields.io/badge/tests-186_passing-3fb950?style=flat-square&labelColor=0b0b0b)
[![Live](https://img.shields.io/badge/live-railway.app-474744?style=flat-square&labelColor=0b0b0b)](https://lazy-ai-production-e4afb6f0.up.railway.app/)
[![License](https://img.shields.io/badge/license-MIT-474744?style=flat-square&labelColor=0b0b0b)](LICENSE)

<table align="center">
<tr>
<td align="center" valign="top" width="170">
<img src="assets/logos/openui.svg" width="56" height="56" alt="OpenUI" /><br />
<b>OpenUI</b><br />
<sub>The screens. The AI writes OpenUI Lang, and OpenUI parses it.</sub>
</td>
<td align="center" valign="top" width="170">
<img src="assets/logos/nebius.svg" width="56" height="56" alt="Nebius" /><br />
<b>Nebius Token Factory</b><br />
<sub>The models. One writes screens, one reads photos.</sub>
</td>
<td align="center" valign="top" width="170">
<img src="assets/logos/deepseek.svg" width="56" height="56" alt="DeepSeek" /><br />
<b>DeepSeek V4.1 Flash</b><br />
<sub>The writer. Every screen, and every lookup it asks for.</sub>
</td>
</tr>
</table>

![Node](https://img.shields.io/badge/Node-22+-5fa04e?style=flat-square&logo=nodedotjs&logoColor=white&labelColor=0b0b0b)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178c6?style=flat-square&logo=typescript&logoColor=white&labelColor=0b0b0b)
![Fastify](https://img.shields.io/badge/Fastify-5-f7f7f7?style=flat-square&logo=fastify&logoColor=white&labelColor=0b0b0b)
![Vitest](https://img.shields.io/badge/Vitest-5-6e9f18?style=flat-square&logo=vitest&logoColor=white&labelColor=0b0b0b)
![Zod](https://img.shields.io/badge/Zod-4-3e67b1?style=flat-square&logo=zod&logoColor=white&labelColor=0b0b0b)

</div>

Mom wants to know if it will rain tomorrow. Dad has a bill he can't make sense of. Grandpa needs a message for his
landlord, because the kitchen tap is leaking again.

None of them will type a prompt. Most of them never will. A blank box with a blinking cursor asks you to know what
to say, how to say it, and what the AI can do. That's a lot to ask of someone who just wants an answer.

Lazy AI turns it around. **It asks, and you tap.** Every answer arrives as a small screen: a title, a few
facts, a card, and big numbered choices for what you'd want next. Tap one. Or show it a photo. Or say it out loud.
Typing is always there, and never needed.

Behind every screen, the AI has written a tiny app in OpenUI Lang. Lazy AI parses it with OpenUI and draws it, one
screen at a time, in your language. When the answer needs today's facts, the AI looks them up first, and tells you
where they came from.

Lazy AI is an entry in **Burn The Chat**, the OpenUI buildathon.

**For the judges:** open the [live app](https://lazy-ai-production-e4afb6f0.up.railway.app/app/) on your phone and
tap. Or open the [landing page](https://lazy-ai-production-e4afb6f0.up.railway.app/) on a laptop to watch the
OpenUI Lang change beside the phone as you tap. To run it yourself, `pnpm install && pnpm start` plays a recorded
sample with no keys at all. [Set up and run](SETUP.md) has the rest.

## Watch it

<a href="https://youtu.be/wf_CIvLdPiQ"><img src="assets/video-thumbnail.jpg" width="720" alt="Lazy AI demo video, 1 minute 20: too lazy to prompt? It asks, you tap. A phone shows the home screen with six numbered choices." /></a>

A message to a landlord in five taps, a bill read from a photo, a recipe, a bill split four ways and the live
weather, each one its own screen.

## How it works

1. **You open it and pick.** The first screen offers six things to start with. There's no box to fill, just
   numbers. The first time, you choose your language: English, Hindi, Kannada, Tamil, Telugu, Bengali or Marathi.
2. **The AI writes a screen, not a paragraph.** DeepSeek V4.1 Flash answers in OpenUI Lang: a `Title`, some
   `Text`, `Facts`, a `Card`, and `Choices` for what comes next. Lazy AI parses it with OpenUI's `createParser`,
   evaluates it with `evaluateRoot`, and draws it as an app screen.
3. **It looks things up before it answers.** When the question needs a live fact, the model calls a tool first:
   today's date where you are, the weather from Open-Meteo, or a web search through Tavily. The screen says what it looked up.
   It is told never to state a price, a time, the news or the weather it did not look up.
4. **Show it, say it, or tap it.** A photo of a bill or a form is read by Gemma 3 27B, then explained on a screen.
   The microphone turns speech into a reply. Read aloud speaks the screen in your language.
5. **Every answer is something you can use.** Copy it, share it, or try again for a fresh one. Back and Start over
   are always one tap away.

<table align="center">
<tr>
<td align="center" valign="top" width="25%"><b>Start here</b><br /><br /><img src="assets/screens/app-home.jpg" width="200" alt="The Lazy AI home screen: 'No typing needed. Tap what you need.' and six numbered choices." /></td>
<td align="center" valign="top" width="25%"><b>Will it rain tomorrow?</b><br /><br /><img src="assets/screens/app-weather.jpg" width="200" alt="Rain in Mysuru: chance of rain 0%, 17 to 28 degrees, cloudy, with a line saying it was looked up from open-meteo.com." /></td>
<td align="center" valign="top" width="25%"><b>A photo of a bill</b><br /><br /><img src="assets/screens/app-photo.jpg" width="200" alt="A sample electricity bill read from a photo: account, units used, amount due and due date, with how many days are left." /></td>
<td align="center" valign="top" width="25%"><b>A message to the boss</b><br /><br /><img src="assets/screens/app-message.jpg" width="200" alt="A sick-day message to a boss, with Copy and Share, and choices to make it shorter or more polite." /></td>
</tr>
</table>

### One answer, two ways to read it

The landing page puts the real app in a phone and shows, beside it, exactly what the AI wrote for the screen on it.
Tap in the phone and the paper changes.

<img src="assets/screens/landing.jpg" width="100%" alt="The Lazy AI landing page: the pitch on the left, the live app in a phone in the middle, and a paper strip headed 'What the AI wrote' with the OpenUI Lang of the screen on the phone." />

This is the screen from the banner, word for word. The model wrote the left side. Lazy AI drew the right side.

<table>
<tr><th>The model writes OpenUI Lang</th><th>Lazy AI draws "What can I cook?"</th></tr>
<tr>
<td valign="top">

```
root = Sms([title, ask, kitchen])
title = Title("What can I cook?")
ask = Text("Tell me what you have and I will give you a recipe with amounts and steps.")
kitchen = Choices([eggs, rice, chicken, veg, pasta, other])
eggs = Choice("Eggs and bread")
rice = Choice("Rice and dal")
chicken = Choice("Chicken")
veg = Choice("Only vegetables")
pasta = Choice("Pasta or noodles")
other = Choice("Something else")
```

</td>
<td valign="top" align="center"><img src="assets/screens/app-cook.jpg" width="240" alt="The 'What can I cook?' screen: the question in large type, then Eggs and bread, Rice and dal, Chicken as big numbered rows." /></td>
</tr>
</table>

### The components

| Component | On the screen |
|---|---|
| `Title` | The heading at the top of the pass |
| `Text` | A line or two in easy reading type |
| `Fact`, `Facts` | Labelled values in a grid, like a ticket |
| `List` | Bullets, or numbered steps |
| `Card` | A boxed part with its own heading, like a drafted message |
| `Divider` | A rule between two parts of a long answer |
| `Meter` | A bar with a score, like 7 of 10 |
| `Link` | A labelled web address |
| `Choices`, `Choice` | Big numbered rows to tap |
| `Confirm` | Yes and No |
| `Form`, `Field` | Questions asked one at a time, with the right keyboard for each |

## Real runs

All measured on 19 December 2026 against the live model, by walking the app in headless Chrome at 390 by 844.
Nothing here is scripted.

| What was asked | What happened |
|---|---|
| Home, then "Write a message for me", "My boss", "I'm sick today" | Three screens in 1.1, 1.3 and 1.9 s. The message kept `[boss's name]` and `[your name]` as blanks instead of inventing them |
| "Will it rain in Mysuru tomorrow?" | Looked up the weather and the date, 4.4 s. Named open-meteo.com on the screen |
| "What time does the Shatabdi from Chennai to Mysuru leave?" (live server) | Searched the web and checked the date, 6.1 s. 06:00 departure, the stops, "does not run on Wednesdays", sources named |
| A photo of a sample electricity bill (live server) | Read and explained in 10.5 s end to end: amount, due date, and "9 days from today" |
| Try again | A fresh screen in place, 2.8 s |
| 30 live screens in an earlier run | 30 of 30 parsed and drew with no errors. Median 1.7 s, slowest one in ten 2.7 s |
| Cost per screen | About $0.001 for a plain screen (3.1k to 3.4k tokens in, 110 to 250 out). About $0.003 when it looks something up first |
| `pnpm test` | 186 tests, no network |
| `pnpm typecheck` | Clean |

## The tech, part by part

| Part | Built with | What it does |
|---|---|---|
| Screen language | OpenUI Lang, `@openuidev/lang-core` 1.3.0: `createParser`, `evaluateRoot` | Parses the model's screen and evaluates its expressions. `src/render.ts` |
| Component library | `createLibrary`, `defineComponent`, `defineFunction`, `defineAction` | The components above, the `@Money` and `@Percent` functions and the `@StartOver` action. `src/library.ts` |
| Model instructions | `generateSystemPrompt` | Writes the component signatures into the system prompt, with the rules for small screens, lookups and photos. `src/prompt.ts` |
| Screens to draw | Own code | Turns the evaluated OpenUI tree into screen blocks the app draws. `src/screen.ts` |
| The writer | `deepseek-ai/DeepSeek-V4.1-Flash-1017` on [Nebius Token Factory](https://tokenfactory.nebius.com), through the `openai` 7 SDK | Writes every screen. Temperature 0.3, 2500 tokens, up to 3 rounds of tool calls. `src/brain.ts` |
| Lookups | OpenAI-style tool calling: `today`, `weather` from [Open-Meteo](https://open-meteo.com) (free, no key), `search_web` from [Tavily](https://tavily.com) | Live facts before the answer, each named on the screen. `src/tools.ts` |
| Photos | `google/gemma-3-27b-it` on Nebius Token Factory | Reads the words in a photo of a bill, a form or a label. `src/brain.ts` |
| The app | HTML, CSS and plain JavaScript, a web app manifest and a service worker | One screen at a time, big rows, read aloud, the microphone, the camera, copy, share, try again, seven languages. Installs to the home screen. `public/app/` |
| Landing page | HTML, CSS and plain JavaScript | The real app in a phone, with the OpenUI Lang of its current screen beside it. `public/index.html`, `public/phone.js` |
| Conversations | Own code | One per person, in memory, with the last answer kept for Try again. `src/session.ts`, `src/engine.ts` |
| Forms and replies | Own code | One question at a time, each answer checked. `2`, `two` or the words of a choice all work. `src/form.ts`, `src/reply.ts` |
| Limits and privacy | Own code | Rate limits per person, 1500 model calls a day per server, people logged as a salted one-way tag. `src/limits.ts`, `src/privacy.ts` |
| Sample | OpenUI Lang screens recorded from the live model | Plays with no key, through the real renderer. `tapes/sample.json`, `src/tape.ts`, `src/replay.ts` |
| Server | Node 22, TypeScript 7, Fastify 5, Zod 4 | One process for the pages and the API. `src/server.ts`, `src/app.ts`, `src/channels/web.ts` |
| Hosting | Railway, from the `Dockerfile` on `node:22-slim` | The live app and landing page |
| Tests | Vitest 5 | 186 tests over the renderer, the tools, photos, forms, the engine, the sample, the API and this README. `test/` |

Without a Nebius key, Lazy AI plays the recorded sample. Without a Tavily key, it still knows the date and the
weather, and says when it can't look something up. Photos can be turned off with `PHOTOS=0`.

## Run it yourself

The full guide, from a fresh clone, is in [SETUP.md](SETUP.md). The short version needs Node 22 and pnpm:

```bash
git clone https://github.com/padmanabhan-r/lazy-ai.git
cd lazy-ai
pnpm install
pnpm start        # http://localhost:8790 and http://localhost:8790/app/
```

With no keys, the app plays the sample. Add keys to a `.env` file for the live model:

| Variable | For |
|---|---|
| `NEBIUS_API_KEY` | The live model and photo reading. Without it, the sample plays. Optional |
| `TAVILY_API_KEY` | Web search. Without it, the model still has the date and the weather. Optional |
| `PHOTOS`, `PHOTO_MODEL` | `PHOTOS=0` turns photo reading off. `PHOTO_MODEL` picks the reader (default `google/gemma-3-27b-it`). Optional |
| `AI_MODEL`, `AI_MAX_TOKENS` | Which model writes the screens (default `deepseek-ai/DeepSeek-V4.1-Flash-1017`) and its answer budget (default 2500). Optional |
| `MODEL_CALLS_PER_DAY` | Model calls for the whole server, per UTC day (default 1500). Optional |
| `LIMIT_PER_MINUTE`, `LIMIT_PER_HOUR`, `LIMIT_PER_DAY` | Turns each person may take (defaults 12, 40, 150). Optional |
| `PORT`, `HOST` | Where the server listens (default `127.0.0.1:8790`). Optional |
| `TRUST_PROXY` | `1` behind a host's proxy or a tunnel |
| `REPLAY_FILE` | A recorded sample to play instead of `tapes/sample.json`. Optional |
| `LOG_SALT` | Salt for the one-way tags in the logs (random on each start if unset). Optional |
| `PUBLIC_URL`, `TELEGRAM_*`, `TWILIO_*`, `PUBLIC_SMS_NUMBER`, `PUBLIC_WHATSAPP_*`, `PUBLIC_TELEGRAM_BOT`, `SMS_MAX_SEGMENTS` | Text-message channels the server also has. Off unless set. [SETUP.md](SETUP.md) covers them |

## Status and limits

Working end to end, live: the app, the landing page, lookups, photos, the microphone, read aloud, try again, copy
and share, in seven languages, with 186 tests.

- Conversations live in memory, so a restart forgets them. One server is the design.
- The microphone uses the browser's own speech recognition, so it works in Chrome and Safari but not every browser.
  Read aloud needs a voice for the chosen language on the phone; the button hides when there isn't one.
- A blurry or dark photo reads poorly. The app says so and asks for another.
- The sample follows its own paths only. Off the path, it says so and asks for a number.

## Next steps

- **Memory that survives a restart.** Keep conversations in a small store, so a deploy forgets nobody.
- **More lookups.** Train times, exchange rates and government scheme rules, each as a tool the model can call.
- **Reminders.** "Remind me when this bill is due" as a screen that comes back on the day.

## Repository

| Path | What it is |
|---|---|
| `src/library.ts` | The OpenUI component library |
| `src/render.ts`, `src/screen.ts` | OpenUI Lang in, screen blocks out |
| `src/prompt.ts` | The model's instructions, generated from the library |
| `src/brain.ts` | Nebius Token Factory: the screen writer with its tool loop, and the photo reader |
| `src/tools.ts` | `today`, `weather`, `search_web` |
| `src/engine.ts` | Reads each tap against the screen, runs forms, photos and Try again, asks the model |
| `src/form.ts`, `src/reply.ts`, `src/words.ts` | One question at a time; `2`, `two`, `the second one` |
| `src/session.ts`, `src/limits.ts`, `src/privacy.ts` | Conversations, rate limits, log tags |
| `src/tape.ts`, `src/replay.ts`, `src/tape-file.ts`, `tapes/` | The sample, played with no key |
| `src/channels/` | The web API, and the text-message channels |
| `src/app.ts`, `src/server.ts` | The web server and its start-up |
| `public/app/` | The app: screens, manifest, service worker, fonts, icons |
| `public/index.html`, `public/phone.js`, `public/style.css` | The landing page |
| `scripts/` | `pnpm record`, `pnpm print` |
| `test/` | The test suite |
| `assets/` | The banner and its HTML source, screenshots and logos for this page |
| `SETUP.md` | From a fresh clone to the live model |
| `devlog.md` | The build log |

```bash
pnpm test               # 186 tests, no network
pnpm typecheck
pnpm record             # record a new sample from the live model
```

## License

[MIT](LICENSE)
