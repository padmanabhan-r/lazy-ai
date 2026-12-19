<div align="center">

<img src="assets/banner.jpg" width="100%" alt="Brick: apps for any phone, even the one in the drawer. On the left, the headline. On the right, the OpenUI Lang the AI wrote for a bill split, and a phone showing the text message it became." />

# Brick

**Apps for any phone, by text message.**

[![Set up and run](https://img.shields.io/badge/Set_up_and_run-SETUP.md-b4c98a?style=for-the-badge&logo=gnubash&logoColor=1c2414)](SETUP.md)
[![Try it without a phone](https://img.shields.io/badge/Try_it-without_a_phone-aeb3aa?style=for-the-badge&logo=googlechrome&logoColor=17191b)](#try-it-without-a-phone)
[![Build log](https://img.shields.io/badge/Build_log-devlog.md-34383c?style=for-the-badge&logo=readthedocs&logoColor=white)](devlog.md)

[![Burn The Chat](https://img.shields.io/badge/Burn_The_Chat-OpenUI_buildathon-b4c98a?style=flat-square&labelColor=17191b)](https://www.burnthechat.com/)
![Track](https://img.shields.io/badge/track-Wildcard-c5d99c?style=flat-square&labelColor=17191b)
![Renders](https://img.shields.io/badge/renders-OpenUI_Lang-e8ebe4?style=flat-square&labelColor=17191b)
![Channels](https://img.shields.io/badge/channels-SMS_%C2%B7_WhatsApp_%C2%B7_Telegram_%C2%B7_web-aeb3aa?style=flat-square&labelColor=17191b)
![Tests](https://img.shields.io/badge/tests-125_passing-3fb950?style=flat-square&labelColor=17191b)
[![License](https://img.shields.io/badge/license-MIT-7b8078?style=flat-square&labelColor=17191b)](LICENSE)

<table align="center">
<tr>
<td align="center" valign="top" width="145">
<img src="assets/logos/openui.svg" width="56" height="56" alt="OpenUI" /><br />
<b>OpenUI</b><br />
<sub>The screens. The AI writes OpenUI Lang, and OpenUI parses it.</sub>
</td>
<td align="center" valign="top" width="145">
<img src="assets/logos/nebius.svg" width="56" height="56" alt="Nebius" /><br />
<b>Nebius Token Factory</b><br />
<sub>The AI. DeepSeek V4.1 Flash writes every live screen.</sub>
</td>
<td align="center" valign="top" width="145">
<img src="assets/logos/twilio.svg" width="56" height="56" alt="Twilio" /><br />
<b>Twilio</b><br />
<sub>The plain texts. Webhooks in, TwiML and API replies out.</sub>
</td>
<td align="center" valign="top" width="145">
<img src="assets/logos/whatsapp.svg" width="56" height="56" alt="WhatsApp" /><br />
<b>WhatsApp</b><br />
<sub>The chat app. The same screens, with bold for headings.</sub>
</td>
<td align="center" valign="top" width="145">
<img src="assets/logos/telegram.svg" width="56" height="56" alt="Telegram" /><br />
<b>Telegram</b><br />
<sub>The bot. Choices arrive as real reply buttons.</sub>
</td>
</tr>
</table>

![Node](https://img.shields.io/badge/Node-22+-5fa04e?style=flat-square&logo=nodedotjs&logoColor=white&labelColor=17191b)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178c6?style=flat-square&logo=typescript&logoColor=white&labelColor=17191b)
![Fastify](https://img.shields.io/badge/Fastify-5-e8ebe4?style=flat-square&logo=fastify&logoColor=white&labelColor=17191b)
![Vitest](https://img.shields.io/badge/Vitest-5-6e9f18?style=flat-square&logo=vitest&logoColor=white&labelColor=17191b)
![Zod](https://img.shields.io/badge/Zod-4-3e67b1?style=flat-square&logo=zod&logoColor=white&labelColor=17191b)

</div>

It's late. Dinner is over, four of you are squinting at a bill for $186.40, and the only phone with signal is
the old one from the drawer. No apps. No data. Just texts.

So you text Brick.

```
BRICK
Little apps by text. Pick one, or just text what you need.

1) Split a bill
2) Cook with what I have
3) Pub quiz, 3 questions
Reply 1, 2 or 3
```

You reply `1`. Brick asks how much the bill was, then how many of you, then the tip. One question per text.
Then it hands you the answer, worked out to the cent:

```
SPLIT THE BILL
--- 4 people, 18% tip ---
Bill: $186.40
Tip: $33.55
Each pays: $54.99

1) Round each up
2) Split another bill
3) Main menu
Reply 1, 2 or 3
```

Reply `1` and everyone pays a round $55. Reply `two` or `the second one` and it still knows what you meant.

That's Brick. You text it, and the AI answers with an interface, not a paragraph. There are choices to pick,
short forms, cards and progress bars, all made of plain text. Reply `2` and you've pressed button 2. It works on a
flip phone from 2005, on WhatsApp and on Telegram.

Brick is an entry in **Burn The Chat**, the OpenUI buildathon, in the Wildcard track.

**For the judges:** clone it, run `pnpm install && pnpm start`, open `http://localhost:8790` and press
**Watch the sample**. No keys, no phone, no account. [Set up and run](SETUP.md) has the rest.

## How it works

For every reply, the AI writes a screen in [OpenUI Lang](https://www.openui.com/docs), the compact UI language from
OpenUI. Brick's renderer turns that screen into text messages.

This is what the model wrote for the bill above, next to what the phone received:

<table>
<tr><th>The model writes OpenUI Lang</th><th>The phone gets a text</th></tr>
<tr>
<td>

```
root = Sms([title, card, menu])
title = Title("Split the bill")
card = Card("4 people, 18% tip", [bill, tip, each])
bill = Fact("Bill", @Money(186.4))
tip = Fact("Tip", @Money(@Percent(186.4, 18)))
each = Fact("Each pays",
  @Money((186.4 + @Percent(186.4, 18)) / 4))
menu = Choices([up, again, home])
up = Choice("Round each up")
again = Choice("Split another bill")
home = Choice("Main menu", @StartOver())
```

</td>
<td>

```
SPLIT THE BILL
--- 4 people, 18% tip ---
Bill: $186.40
Tip: $33.55
Each pays: $54.99

1) Round each up
2) Split another bill
3) Main menu
Reply 1, 2 or 3
```

</td>
</tr>
</table>

The phone page shows the same thing as it happens: the conversation in the middle, and beside it the OpenUI Lang
behind the last reply and what it cost in texts.

<img src="assets/screens/web-bill.jpg" width="100%" alt="The Brick phone page. On the left, the headline and the Watch the sample button. In the middle, a phone showing the bill split result. On the right, the OpenUI Lang the screen was written in, marked as parsed cleanly, and its cost: one text, one segment." />

A few things happen on the way:

1. **OpenUI parses it.** Brick uses OpenUI's own parser and evaluator from `@openuidev/lang-core`, with a component
   library built for text messages. Nothing is scraped out of prose.
2. **The sums are done by the renderer, not the model.** `@Money`, `@Percent` and plain `+ - * /` are evaluated by
   OpenUI as the screen is drawn. The model says how to work out the amount, and the arithmetic is exact.
3. **Choices become numbers.** Each `Choice` is numbered, and a reply of `2`, `two`, `#2`, `the second one` or the
   words of the label presses it. A number that isn't on the screen gets a quick "There's no 7 on this one" with no
   AI call.
4. **Forms are asked one question per text.** A `Form` never reaches the phone as a form. Brick asks each field in
   turn and checks the answer: amounts, numbers, percents, yes or no, a pick from a list. When the last answer is
   in, the model gets them all at once. Three questions cost one AI call, not three.
5. **It fits the line.** Curly quotes, long dashes and emoji are swapped for plain characters, so a text stays in
   the GSM alphabet: 160 characters a segment instead of 70. A long reply is cut between paragraphs into numbered
   texts, and the choices always stay together. Hindi stays Hindi.
6. **Each channel gets its own look.** Capitals on a plain text, bold on WhatsApp, bold and real reply buttons on
   Telegram.

<table align="center">
<tr>
<td align="center" valign="top" width="33%"><img src="assets/screens/phone-menu.jpg" width="100%" alt="The home menu as a text: Brick, little apps by text, three numbered choices and Reply 1, 2 or 3." /><br /><sub><b>The menu.</b> Three apps in one text.</sub></td>
<td align="center" valign="top" width="33%"><img src="assets/screens/phone-form.jpg" width="100%" alt="The bill form asking how many people are paying, after the amount was answered." /><br /><sub><b>The form.</b> One question per text, no AI call.</sub></td>
<td align="center" valign="top" width="33%"><img src="assets/screens/phone-rounded.jpg" width="100%" alt="The rounded-up result: each pays $55.00, you collect $220.00, the tip becomes $33.60, with a line ready for the group chat." /><br /><sub><b>Round each up.</b> Reply 1, sums redone.</sub></td>
</tr>
</table>

### The components

| Component | On the phone |
|---|---|
| `Title` | A heading in capitals |
| `Text` | A line or two of plain text |
| `Fact`, `Facts` | `Label: value` lines |
| `List` | `- item` lines, or numbered steps |
| `Card` | A heading in dashes with its lines beneath |
| `Divider` | A thin line between two parts of a long text |
| `Meter` | `Score: #######--- 7/10` |
| `Link` | A labelled web address |
| `Choices`, `Choice` | Numbered options and a "Reply 1, 2 or 3" line |
| `Confirm` | A question and "Reply YES or NO" |
| `Form`, `Field` | Questions asked one text at a time |

The model is taught these from the library itself: OpenUI writes the component signatures into the system prompt,
and Brick adds a few rules about writing for a small screen.

## Try it without a phone

Run Brick and open `http://localhost:8790`. There's a phone on the page. Text it, tap the quick replies, or press
**Watch the sample** and it texts itself. Beside the phone you can see the OpenUI Lang behind every reply and how
many SMS segments it cost.

The sample needs no keys. Its screens are written in the same OpenUI Lang the model writes and played through the
real renderer, so the bill splitter does real sums on whatever numbers you type. With a Nebius key on the server,
switch to **Live model** and the AI writes every screen. `pnpm record` saves a fresh sample from the live model.

<img src="assets/screens/web-quiz.jpg" width="100%" alt="The phone page at the end of the pub quiz: a Final score text with a meter of hashes reading 3/3, and beside it the OpenUI Lang with the Meter component." />

## Where it runs

| Channel | Webhook | Notes |
|---|---|---|
| Plain text (SMS) | `POST /twilio/sms` | A Twilio number. TwiML reply, one `<Message>` per text |
| WhatsApp | `POST /twilio/whatsapp` | Twilio's WhatsApp sandbox or a WhatsApp sender |
| Telegram | `POST /telegram/webhook` | A bot from @BotFather. Choices show as reply buttons |
| Browser | `POST /api/phone` | The phone page, sample or live |

One engine sits behind all of them. It keeps each conversation in memory, for six hours of quiet. Each sender gets
a few texts a minute. The server has a daily cap on AI calls. Phone numbers never reach the logs: a sender is
logged as a short one-way tag.

If the model takes longer than Twilio will wait, Brick answers the webhook empty and sends the texts through
Twilio's API as soon as they're ready.

## Real runs

Measured on 18 December 2026 on a laptop, with the free sample and no model calls. The sample's own 17-reply script,
read from `GET /api/info`, was posted one reply at a time to `POST /api/phone` on a local server.

| What was measured | Result |
|---|---|
| Screens written in OpenUI Lang | 15, and all 15 parsed and rendered with no errors |
| Form questions | 2 of the 17 replies came from the `Form` itself, with no AI call |
| Texts sent | 17 texts, 21 SMS segments, every one in the GSM alphabet |
| Longest reply | 2 segments (the rounded-up bill, the recipe steps) |
| Server round trip per reply | 3 ms at most |
| The bill: `$186.40`, `four` people, `18` | Tip $33.55, each pays $54.99. Rounded up: $55.00 each, $220.00 collected, tip $33.60 |
| The quiz: `3`, `160`, `nokia` | 3 of 3, drawn by `Meter` as `##########` |
| `pnpm test` | 125 tests in 10 files, all passing in under a second, no network |
| `pnpm typecheck` | Clean |

## The tech, part by part

| Part | Built with | What it does |
|---|---|---|
| Screen language | OpenUI Lang, `@openuidev/lang-core` 1.3.0: `createParser`, `evaluateRoot` | Parses the model's screen and evaluates its expressions. `src/render.ts` |
| Component library | `createLibrary`, `defineComponent`, `defineFunction`, `defineAction` | The components above, the `@Money` and `@Percent` functions and the `@StartOver` action, each drawn as text. `src/library.ts` |
| Model instructions | `generateSystemPrompt` | Writes the component signatures into the system prompt, plus Brick's small-screen rules. `src/prompt.ts` |
| AI | `deepseek-ai/DeepSeek-V4.1-Flash-1017` on [Nebius Token Factory](https://tokenfactory.nebius.com), through the `openai` 7 SDK at `api.tokenfactory.nebius.com/v1` | Writes each live screen. Temperature 0.3, 2500 tokens by default. `src/brain.ts` |
| Reply reading | Own code | `2`, `two`, `#2`, `the second one`, `yep`, or the words of a label. `src/reply.ts`, `src/words.ts` |
| Forms | Own code | One question per text, each answer checked, then one AI call. `src/form.ts` |
| Fitting the line | Own code | GSM alphabet, segment counts, cutting long replies, the look per channel. `src/sms.ts`, `src/style.ts` |
| Conversations | Own code | One per sender, in memory, gone after six hours of quiet. `src/session.ts`, `src/engine.ts` |
| Limits and privacy | Own code | 12 texts a minute, 40 an hour and 150 a day per sender, 1500 AI calls a day per server, and senders logged as a salted one-way tag. `src/limits.ts`, `src/privacy.ts` |
| Channels | Twilio Messaging (SMS, WhatsApp), the Telegram Bot API | Webhooks with signature and secret checks. `src/channels/twilio.ts`, `src/channels/telegram.ts` |
| Phone page | HTML, CSS and plain JavaScript | The phone, the sample player and the OpenUI Lang panel. `public/`, `src/channels/web.ts` |
| Sample | OpenUI Lang screens joined by replies | Plays with no key, through the real renderer. `src/tape.ts`, `src/replay.ts` |
| Server | Node 22, TypeScript 7, Fastify 5, Zod 4 | One process for the page, the API and every webhook. `src/server.ts`, `src/app.ts` |
| Tests | Vitest 5 | 125 tests over the renderer, reply reading, forms, segments, limits, the engine, the sample, every channel and this README. `test/` |
| Deploy | `Dockerfile` on `node:22-slim` | Runs it on port 8790 on any container host |

Without a Nebius key, every channel answers with the sample, so the webhooks can be tested before any credit is
spent. If the model can't be reached, the phone gets a short plain text saying so.

## Run it yourself

The full guide, from a fresh clone to a live Telegram bot, is in **[SETUP.md](SETUP.md)**. The short version needs
Node 22.9 or newer and pnpm 10 (`corepack enable`):

```bash
git clone https://github.com/padmanabhan-r/brick.git && cd brick
pnpm install
pnpm start          # http://localhost:8790, the sample needs no keys
```

To add the AI and the phone channels, copy `.env.example` to `.env` and fill in what you need:

| Variable | For |
|---|---|
| `NEBIUS_API_KEY` | The AI. Without it, every channel answers with the sample. Optional |
| `BRICK_MODEL`, `BRICK_MAX_TOKENS` | Which model (default `deepseek-ai/DeepSeek-V4.1-Flash-1017`) and its answer budget (default 2500). Optional |
| `PORT`, `HOST` | Where the server listens (default `127.0.0.1:8790`). Optional |
| `PUBLIC_URL` | The public https address. Twilio signatures are checked against it |
| `TRUST_PROXY` | `1` behind a tunnel or a host's proxy |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` | Turn on `/twilio/sms` and `/twilio/whatsapp`, check signatures, send slow answers |
| `TWILIO_REPLY_WITHIN_MS` | How long to wait before answering the webhook empty and sending through the API (default 11000). Optional |
| `TWILIO_ENABLED`, `TWILIO_SKIP_SIGNATURE` | Turn on the Twilio routes without a token, or skip the signature check, for local testing. Optional |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET` | Turn on `/telegram/webhook` and check each update |
| `PUBLIC_SMS_NUMBER`, `PUBLIC_WHATSAPP_NUMBER`, `PUBLIC_WHATSAPP_JOIN`, `PUBLIC_TELEGRAM_BOT` | Shown on the phone page so visitors can text Brick. Optional |
| `LIMIT_PER_MINUTE`, `LIMIT_PER_HOUR`, `LIMIT_PER_DAY` | Texts each sender may send (defaults 12, 40, 150). Optional |
| `MODEL_CALLS_PER_DAY` | AI calls for the whole server, per UTC day (default 1500). Optional |
| `SMS_MAX_SEGMENTS` | Longest plain text before a reply is cut into several (default 3). Optional |
| `REPLAY_FILE` | A recorded sample to play instead of the built-in one. Optional |
| `LOG_SALT` | Salt for the one-way sender tags in the logs (random on each start if unset). Optional |

## Status and limits

Working end to end: the phone page with the sample, the renderer, reply reading, forms and every channel's webhook,
all covered by tests. With a Nebius key, the live model writes every screen.

- Conversations live in memory, so a restart forgets them. One server is the design.
- A US number needs A2P 10DLC registration or toll-free verification before US carriers deliver its texts, and
  that takes days. Telegram and Twilio's WhatsApp sandbox work straight away.
- Brick doesn't look anything up. It won't invent prices, times or availability, and says so when asked.
- The sample only follows its own paths. Off the path, it says so and asks for a number.

## Next steps

- **Lookups.** Let a screen ask for live data, such as a bus time or an exchange rate, before it is drawn.
- **Memory that survives a restart.** Keep conversations in a small store, so a deploy forgets nobody.
- **More apps.** A shared shopping list or a reminder by text, each a screen the model writes.

## Repository

| Path | What it is |
|---|---|
| `src/library.ts` | The SMS component library: each component draws itself as text |
| `src/render.ts` | OpenUI Lang in, text messages out |
| `src/engine.ts` | Reads each reply against the screen, runs forms, asks the model |
| `src/reply.ts`, `src/words.ts` | `2`, `two`, `the second one`, `yep` |
| `src/form.ts` | One question per text, answers checked |
| `src/sms.ts`, `src/style.ts` | GSM alphabet, segments, cutting long replies, the look per channel |
| `src/prompt.ts` | The model's instructions, generated from the library |
| `src/brain.ts` | Nebius Token Factory |
| `src/session.ts`, `src/limits.ts`, `src/privacy.ts` | Conversations, rate limits, log tags |
| `src/tape.ts`, `src/replay.ts`, `src/tape-file.ts` | The sample, played with no key |
| `src/channels/` | Twilio, Telegram, the web phone |
| `src/app.ts`, `src/server.ts` | The web server and its start-up |
| `public/` | The phone page |
| `scripts/` | `pnpm print`, `pnpm record`, `pnpm telegram:webhook` |
| `test/` | The test suite |
| `assets/` | The banner and its HTML source, screenshots and logos for this page |
| `SETUP.md` | From a fresh clone to every channel |
| `devlog.md` | The build log |

```bash
pnpm test               # 125 tests, no network
pnpm typecheck
pnpm print              # the sample conversation, printed as texts
pnpm print sms --lang   # with the OpenUI Lang behind each one
```

## License

[MIT](LICENSE)
