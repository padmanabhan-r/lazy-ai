/**
 * The sample conversation: every screen written in the same OpenUI Lang the model writes, joined by the replies
 * that lead from one to the next. It runs through the real renderer, so the numbers you type into the bill
 * splitter are added up by OpenUI as you watch. `pnpm record` replaces it with one recorded from the live model.
 *
 * In a screen, {{name}} is filled from what the person typed into a form, or from what the path has set.
 */

/** Where a reply leads: a screen id, optionally setting or adding to values the next screens use. */
export type Edge = string | { to: string; set?: Record<string, string | number>; add?: Record<string, number> };

export interface TapeScreen {
  lang: string;
  /**
   * Keys: "start", a choice number ("1"), "yes", "no", "form" (a form was finished), "*" (any other pick or
   * answer), "text" (any free text), or "~pattern" (free text matching a pattern).
   */
  on?: Record<string, Edge>;
  /** What the model looked up when it wrote this screen, as the app shows it. */
  lookups?: string[];
}

export interface Tape {
  name: string;
  start: string;
  screens: Record<string, TapeScreen>;
  /** The replies the "watch" button types, in order. */
  script: string[];
}

const home: TapeScreen = {
  lang: `root = Sms([title, intro, menu])
title = Title("Lazy AI")
intro = Text("Little apps by text. Pick one, or just text what you need.")
menu = Choices([bill, cook, quiz])
bill = Choice("Split a bill")
cook = Choice("Cook with what I have")
quiz = Choice("Pub quiz, 3 questions")`,
  on: {
    "1": "split-form",
    "2": "cook",
    "3": { to: "q1", set: { score: 0 } },
    "~bill|split|pay|owe": "split-form",
    "~cook|recipe|dinner|food|eat|hungry": "cook",
    "~quiz|trivia|game|play": { to: "q1", set: { score: 0 } },
  },
};

// The bill splitter: a form, then sums done by OpenUI on whatever was typed.
const share = `({{total}} + @Percent({{total}}, {{tip}})) / {{people}}`;

const splitForm: TapeScreen = {
  lang: `root = Sms([title, form])
title = Title("Split the bill")
form = Form([total, people, tip])
total = Field("total", "How much was the bill?", "money")
people = Field("people", "How many people are paying?", "number")
tip = Field("tip", "Tip, in percent? 0 for none.", "percent")`,
  on: { form: "split-result" },
};

const splitResult: TapeScreen = {
  lang: `root = Sms([title, card, menu])
title = Title("Split the bill")
card = Card({{people}} + " people, " + {{tip}} + "% tip", [bill, tip, each])
bill = Fact("Bill", @Money({{total}}))
tip = Fact("Tip", @Money(@Percent({{total}}, {{tip}})))
each = Fact("Each pays", @Money(${share}))
menu = Choices([up, again, home])
up = Choice("Round each up")
again = Choice("Split another bill")
home = Choice("Main menu", @StartOver())`,
  on: { "1": "split-round", "2": "split-form" },
};

const splitRound: TapeScreen = {
  lang: `root = Sms([title, card, copy, menu])
title = Title("Rounded up")
card = Card("Each pays " + @Money(each), [got, tip])
each = @Ceil(${share})
got = Fact("You collect", @Money(each * {{people}}))
tip = Fact("Tip becomes", @Money(each * {{people}} - {{total}}))
copy = Text("For the group chat: dinner is " + @Money(each) + " each, tip included.")
menu = Choices([again, home])
again = Choice("Split another bill")
home = Choice("Main menu", @StartOver())`,
  on: { "1": "split-form" },
};

// Cooking with what is in the kitchen.
const cook: TapeScreen = {
  lang: `root = Sms([title, ask, menu])
title = Title("Cook with what I have")
ask = Text("What's mostly in the kitchen?")
menu = Choices([eggs, rice, pasta, home])
eggs = Choice("Eggs and bread")
rice = Choice("Rice and some veg")
pasta = Choice("Pasta and tinned tomatoes")
home = Choice("Main menu", @StartOver())`,
  on: { "1": "eggs", "2": "rice", "3": "pasta", "~egg|bread": "eggs", "~rice|veg": "rice", "~pasta|tomato": "pasta" },
};

function recipe(title: string, meta: string, items: string[]): string {
  return `root = Sms([title, card, menu])
title = Title(${JSON.stringify(title)})
card = Card(${JSON.stringify(meta)}, [need])
need = List(${JSON.stringify(items)})
menu = Choices([steps, other])
steps = Choice("Walk me through it")
other = Choice("Something else")`;
}

function stepsScreen(title: string, steps: string[]): string {
  return `root = Sms([title, steps, menu])
title = Title(${JSON.stringify(title)})
steps = List(${JSON.stringify(steps)}, "numbered")
menu = Choices([other, home])
other = Choice("Another idea")
home = Choice("Main menu", @StartOver())`;
}

function pastaStep(n: number, text: string, last: boolean): string {
  const menu = last
    ? `menu = Choices([other, home])
other = Choice("Another recipe")
home = Choice("Main menu", @StartOver())`
    : `menu = Choices([next, home])
next = Choice("Next step")
home = Choice("Main menu", @StartOver())`;
  return `root = Sms([title, step, done, menu])
title = Title("Tomato pasta")
step = Text(${JSON.stringify(text)})
done = Meter("Step", ${n}, 3)
${menu}`;
}

const screens: Record<string, TapeScreen> = {
  home,
  "split-form": splitForm,
  "split-result": splitResult,
  "split-round": splitRound,
  cook,
  eggs: {
    lang: recipe("Eggy bread", "10 min, serves 2", ["4 slices of bread", "3 eggs", "A splash of milk", "Butter, salt, pepper"]),
    on: { "1": "eggs-steps", "2": "cook" },
  },
  "eggs-steps": {
    lang: stepsScreen("Eggy bread", ["Beat the eggs, milk, salt and pepper", "Soak each slice for 10 seconds", "Fry in butter, 2 minutes a side", "Eat it hot"]),
    on: { "1": "cook" },
  },
  rice: {
    lang: recipe("Veg fried rice", "15 min, serves 2", ["2 cups cooked rice, cold is best", "Any veg, chopped small", "2 eggs, if you have them", "Soy sauce, oil, garlic"]),
    on: { "1": "rice-steps", "2": "cook" },
  },
  "rice-steps": {
    lang: stepsScreen("Veg fried rice", ["Fry the garlic in hot oil, 30 seconds", "Add the veg, fry 3 minutes", "Push aside, scramble the eggs", "Add rice and soy, toss for 3 minutes"]),
    on: { "1": "cook" },
  },
  pasta: {
    lang: recipe("Tomato pasta", "20 min, serves 2", ["200g pasta", "1 tin of chopped tomatoes", "An onion or 2 cloves of garlic", "Oil, salt, any cheese"]),
    on: { "1": "pasta-1", "2": "cook" },
  },
  "pasta-1": {
    lang: pastaStep(1, "Boil a big pot of salted water. Add the pasta and set a timer for 10 minutes.", false),
    on: { "1": "pasta-2" },
  },
  "pasta-2": {
    lang: pastaStep(2, "Meanwhile, soften the onion in oil for 5 minutes. Add the tomatoes and a pinch of salt and let it bubble.", false),
    on: { "1": "pasta-3" },
  },
  "pasta-3": {
    lang: pastaStep(3, "Drain the pasta, keeping a splash of its water. Stir it all into the sauce. Cheese on top.", true),
    on: { "1": "cook" },
  },
};

// The pub quiz: the score is kept along the path and drawn as a Meter at the end.
const quiz = [
  {
    q: "The first text message ever, sent in 1992, said what?",
    options: ["Hello world", "LOL", "Merry Christmas"],
    right: 3,
    fact: "it said Merry Christmas.",
  },
  {
    q: "How many characters fit in one plain text message?",
    options: ["140", "160", "280"],
    right: 2,
    fact: "it's 160.",
  },
  {
    q: "Which phone sold more than any other?",
    options: ["Nokia 1100", "iPhone 6", "Motorola Razr"],
    right: 1,
    fact: "the Nokia 1100 sold over 250 million.",
  },
];

quiz.forEach((item, i) => {
  const id = `q${i + 1}`;
  const next = i + 1 < quiz.length ? `q${i + 2}` : "score";
  const verdict = i === 0 ? "" : `said = Text("{{verdict}}")\n`;
  const parts = i === 0 ? "title, q, menu" : "title, said, q, menu";
  const opts = item.options.map((o, j) => `o${j + 1} = Choice(${JSON.stringify(o)})`).join("\n");
  screens[id] = {
    lang: `root = Sms([${parts}])
title = Title("Pub quiz ${i + 1}/${quiz.length}")
${verdict}q = Text(${JSON.stringify(item.q)})
menu = Choices([${item.options.map((_, j) => `o${j + 1}`).join(", ")}])
${opts}`,
    on: {
      [String(item.right)]: { to: next, set: { verdict: `Right, ${item.fact}` }, add: { score: 1 } },
      "*": { to: next, set: { verdict: `Not quite: ${item.fact}` } },
    },
  };
});

screens.score = {
  lang: `root = Sms([title, said, meter, menu])
title = Title("Final score")
said = Text("{{verdict}}")
meter = Meter("Score", {{score}}, 3)
menu = Choices([again, home])
again = Choice("Play again")
home = Choice("Main menu", @StartOver())`,
  on: { "1": { to: "q1", set: { score: 0 } } },
};

export const SAMPLE_TAPE: Tape = {
  name: "Lazy AI sample",
  start: "home",
  screens,
  script: ["hi", "1", "$186.40", "four", "18", "1", "menu", "2", "pasta", "1", "next", "next", "menu", "3", "3", "160", "nokia"],
};
