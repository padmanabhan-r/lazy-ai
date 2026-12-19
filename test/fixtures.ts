/** A finished bill split, kept as a fixed screen for the renderer tests. */
export const BILL_RESULT = `root = Sms([title, card, menu])
title = Title("Split the bill")
card = Card("4 people, 18% tip", [bill, tip, each])
bill = Fact("Bill", @Money(186.4))
tip = Fact("Tip", @Money(@Percent(186.4, 18)))
each = Fact("Each pays", @Money((186.4 + @Percent(186.4, 18)) / 4))
menu = Choices([up, again, home])
up = Choice("Round each up")
again = Choice("Split another bill")
home = Choice("Main menu", @StartOver())`;
