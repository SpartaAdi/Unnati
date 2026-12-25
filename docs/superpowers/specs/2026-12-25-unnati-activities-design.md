# Unnati: more room, and something to do

25 December 2026. Changes `2026-12-23-unnati-reads-my-words-design.md`.

## Why

He asked for two things.

1. Ten times the room to write: 15,000 characters instead of 1,500, first of all in the questions of "Start here".
2. Practical things to do, such as journaling, for the specific problem: "only by thinking, I'll not be able to improve my emotion".

The app has steps of 30 seconds (for the body, right now), ways out (for the problem: say it, do one thing, let it go) and a practice for the day (a habit in passing). Nothing is there for the feeling itself that takes a few minutes. That is the gap.

## More room

- Every box where he tells something takes 15,000 characters: entries, answers, good things, wins, how it went, what he fears, what he wants to say.
- What stands on a card each day stays short, at 300: the focus, a line of the plan, the result.
- One long text must not push out the others: a request to Gemini has room for 120,000 characters, and an entry that does not fit is left out while shorter, older ones still go.
- The page must not stand still on a long text. Hiding names took 22 seconds for eight long Hindi texts, because each word looked at everything before it. `tests/unit/coach/long.test.ts` keeps that away.

## Something to do

An **activity** takes 5 to 20 minutes and is for how he feels. There are ten, in `src/lib/coach/activities.ts`:

| Key | Name | Minutes | He writes |
|---|---|---|---|
| write | Write it out | 10 | yes |
| worry | Worry on paper | 10 | yes |
| proof | List my proof | 5 | yes |
| prepare | Prepare the talk | 10 | yes |
| thank | Write a thank-you | 5 | yes |
| walk | Walk without my phone | 15 | no |
| breathe | Breathe slowly | 5 | no |
| loosen | Loosen my body | 10 | no |
| talk | Talk to someone I trust | 15 | no |
| enjoy | Do something I enjoy | 20 | no |

### Approaches

1. Gemini invents an activity each time. Personal, but nothing can be counted, nothing works offline, and it can suggest something that does harm.
2. A fixed list and nothing else. Countable, but it fits no specific problem.
3. **Chosen: a fixed list, and Gemini picks from it and says in one sentence how to do it for exactly this moment.** For an activity with writing, that sentence is the question to write about. Without Gemini the app picks by itself and uses its own sentence.

### Which ones, and why

- Calming down helps against anger, letting it out does not: 154 studies, 10,189 people (Kjærvik and Bushman 2024, pubmed.ncbi.nlm.nih.gov/38518585). So no unsent angry letter and no running it off. After anger the first choice is a calm one.
- Writing about it helps a little on average (Frattaroli 2006, 146 studies), and more when he looks at it from outside (Kross and others 2015). So each writing activity has a question and an end, and "Write it out" asks what he would tell a friend.
- Doing things that are worth something to him helps against low mood and worry (behavioural activation, pubmed.ncbi.nlm.nih.gov/32138802). Walking helps too (75 trials, pubmed.ncbi.nlm.nih.gov/39045858).
- Averages say little about one person. So he says after each one whether it got lighter, and his own answers decide the order from then on.

### Where it shows

- **After a hard entry**, on Gemini's reply and on the app's own page: a card "To feel better" with one activity, the sentence and "Do it now". "Another one" shows the next that fits. After the third time in a day, only activities without writing: he has thought enough.
- **For today**: one line "To do" with "Do it now". The newest hard entry of the day decides, else Gemini's advice from the evening, else his plan, else what fits what comes up most. Once done it says so, until something hard comes up after it.
- **In the 30-day plan**: one activity for each of his patterns, chosen from what he said in "Start here". "Another one" changes it.
- **Growth, "What helps me"**: activities next to the steps, with how often it was lighter.

Not on the morning card, which is for reading, and never on a lock screen.

### Doing one

- Without writing: what to do in up to three short lines, then "Lighter" or "Same". "Breathe slowly" has the breathing circle.
- With writing: the one box, with the question as its label. It is saved as an ordinary entry by Good or Tough, and that tap also says whether it helped. Nothing else about entries changes: private, kept here, deleted, copied and read by Gemini as always.
- After what he wrote for an activity no other is offered. That would never end.
- Such an entry opens nothing new: it is about something that is open already. It also does not count towards "the third time today", nor as one more good or tough moment anywhere, and a good one is not taken for a win or a good thing to remember.
- About an entry he keeps here, "Keep this one here" is on from the start.
- Half a text is kept for its own entry only, or for its day until 4 am.
- One belongs to the day it was begun for, until 4 am.
- On a day with a private entry there are none, like all advice.

### What is saved

- A new table `activities`: which one, for which entry, lighter or not. Never a word of his.
- If the entry goes, so does the row.
- An entry written for one is marked (`source` is `activity`).
- 15 points each. A day with only an activity counts as a day.
- Gemini gets counts from it: "walk, lighter 3 of 4 times". What belongs to a private entry or one he keeps here is not counted there.
- An answer from Gemini without a usable sentence is still good: the app's own sentence stands in.

## Not now

Reminders for activities, a timer for each, his own activities, and Gemini writing new ones. If after four weeks nothing is done from here, it should go.
