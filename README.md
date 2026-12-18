# Brick

**Apps for any phone, by text message.**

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

[**Set up and run**](SETUP.md) · [Try the phone in your browser](#try-it-without-a-phone)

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

A few things happen on the way:

- **OpenUI parses it.** Brick uses OpenUI's own parser and evaluator from `@openuidev/lang-core`, with a component
  library built for text messages. Nothing is scraped out of prose.
- **The sums are done by the renderer, not the model.** `@Money`, `@Percent` and plain `+ - * /` are evaluated by
  OpenUI as the screen is drawn. The model says how to work out the amount, and the arithmetic is exact.
- **Choices become numbers.** Each `Choice` is numbered, and a reply of `2`, `two`, `#2`, `the second one` or the
  words of the label presses it. A number that isn't on the screen gets a quick "There's no 7 on this one" with no
  AI call.
- **Forms are asked one question per text.** A `Form` never reaches the phone as a form. Brick asks each field in
  turn and checks the answer: amounts, numbers, percents, yes or no, a pick from a list. When the last answer is
  in, the model gets them all at once. Three questions cost one AI call, not three.
- **It fits the line.** Curly quotes, long dashes and emoji are swapped for plain characters, so a text stays in
  the GSM alphabet: 160 characters a segment instead of 70. A long reply is cut between paragraphs into numbered
  texts, and the choices always stay together. Hindi stays Hindi.
- **Each channel gets its own look.** Capitals on a plain text, bold on WhatsApp, bold and real reply buttons on
  Telegram.

### The components

| Component | On the phone |
|---|---|
| `Title` | A heading in capitals |
| `Text` | A line or two of plain text |
| `Fact`, `Facts` | `Label: value` lines |
| `List` | `- item` lines, or numbered steps |
| `Card` | A heading in dashes with its lines beneath |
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

## Built with

| Part | What it uses |
|---|---|
| Screens | [OpenUI](https://github.com/thesysdev/openui) `@openuidev/lang-core` 1.3: `createLibrary`, `defineComponent`, `defineFunction`, `defineAction`, `createParser`, `evaluateRoot`, `generateSystemPrompt` |
| AI | `deepseek-ai/DeepSeek-V4.1-Flash-1017` on [Nebius Token Factory](https://tokenfactory.nebius.com), through its OpenAI-compatible API |
| Server | Node 22, TypeScript, Fastify 5 |
| Channels | Twilio Messaging (SMS and WhatsApp), the Telegram Bot API |
| Tests | Vitest: 125 tests over the renderer, reply reading, forms, segments, limits, the engine, the replay and every channel |

## Honest limits

- Conversations live in memory, so a restart forgets them. One server is the design.
- A US number needs A2P 10DLC registration or toll-free verification before US carriers deliver its texts, and
  that takes days. Telegram and Twilio's WhatsApp sandbox work straight away.
- Brick doesn't look anything up. It won't invent prices, times or availability, and says so when asked.
- The sample only follows its own paths. Off the path, it says so and asks for a number.

## Files

```
src/library.ts    the SMS component library: each component draws itself as text
src/render.ts     OpenUI Lang in, text messages out
src/engine.ts     reads each reply against the screen, runs forms, asks the model
src/reply.ts      "2", "two", "the second one", "yep"
src/form.ts       one question per text, answers checked
src/sms.ts        GSM alphabet, segments, cutting long replies
src/prompt.ts     the model's instructions, generated from the library
src/brain.ts      Nebius Token Factory
src/replay.ts     the sample, played with no key
src/channels/     Twilio, Telegram, the web phone
public/           the phone page
```
