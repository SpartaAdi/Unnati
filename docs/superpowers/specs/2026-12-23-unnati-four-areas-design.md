# Unnati: my four areas over time

**Status:** approved by the owner on 2026-12-23 ("Add area progress"). Adds to `2026-12-22-unnati-rebuild-design.md` §4.5.

**Why:** he asked how the app shows whether Health, Relationships, Career and Money get better. The scores were saved every week but only the newest was shown until day 30, the weekly scoring was a small grey link, and a score alone is only an opinion.

## What he sees

**In Growth, "My four areas"**, under "My 30 days", from the first scoring on:

```
Health            5  5  6  7   Up 2
  Days I exercised  –  3  4  5   Up 2
Relationships     4  5  5  5   Up 1
Career            6  5  6  6   Same
Money             7  7  7  7   Same
From Wednesday 23 December to Sunday 17 January
```

- The latest six scorings, one per day. A new plan made on the day he scored keeps the fact he gave. The change compares the first and the last number in the row.
- The four numbers in "My 30 days" go, because they stand here now.
- On the day he scored he can still change it. After that it stays as it was.

**The scoring:** a real button in "Your week". In a week with too few entries for "Your week", the button stands in "My four areas" instead, so a quiet week leaves no gap. Hidden on a day with a private entry, like the week itself. When the plan is over, "My 30 days" asks for the scores and the button stands only there.

**One fact, only for the area of the running plan**, under the sliders, 0 to 7, about the last 7 days. He can leave it out, also afterwards. It is asked until the next plan, also when the 30 days are over.

| Area | Question | In the table |
|---|---|---|
| Health | On how many of the last 7 days did you exercise? | Days I exercised |
| Relationships | On how many of the last 7 days did you say what mattered, the same day? | Days I said it the same day |
| Career | On how many of the last 7 days did you speak up? | Days I spoke up |
| Money | On how many of the last 7 days did you keep to your spending plan? | Days I kept to my spending plan |

## Rules

- No database change: the fact is `days` inside `profiles.pillar_scores`, next to the scores of the same moment. The week's own row is not used, because Gemini's answer replaces that field as a whole.
- Weekly scores and facts never go to Gemini. The setup sends the four scores he sets there, as before, and nothing else.
- Going down is shown as plainly as going up, without a colour or a comment.
- What he left out is a dash, never a zero.
- No points for a score. It would reward the number, not the noticing.

## Approaches

- **Chosen: his score with one fact beside it.** Small, honest, no new data.
- *Mark every entry with an area and count those.* One more thing on each entry, and most entries are about work. Can still be done later from the saved entries.
- *Read Apple Health.* A web app can't.
