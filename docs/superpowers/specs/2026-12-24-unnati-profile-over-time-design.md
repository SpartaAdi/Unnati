# Unnati: a profile that grows, and reminders that arrive

24 December 2026. Changes the designs of 22 and 23 December. The owner asked for both parts and left the details to the builder.

## Why

1. The morning read must come from his own check-ins, mostly from the last one or two days, a little from the last two weeks, and from everything the app has learned about him. Not from what he said while the app was being built.
2. What he writes should add up to a record he can look at: how he feels today, how that is changing, what gets better.
3. On his Mac no reminder comes while the browser is closed, and a missed one is not repeated.

## What was found

- Entries are already saved, with what they were about. But a day counted only 15% less than the one after it, so an old problem could outweigh yesterday's.
- Gemini saw seven days, and knew nothing older except counts over two weeks.
- It wrote the focus, but not what to feel and to remember.
- An evening he skipped left the next morning without its advice.
- Something that fits none of the ten patterns was counted nowhere.
- Chrome on a Mac shows a push message only while Chrome runs. Safari's arrive with Safari closed, because macOS receives them. A message waited only 30 minutes, then it was dropped.
- Repeats exist but were off, and nothing pointed to them.

## Part 1: the profile

**Weight.** A day later an entry weighs 35% less. With one entry a day, the last two days make up more than half of the total, and an entry from two weeks ago less than 1%. If he wrote nothing lately, the older ones decide, because only the order counts.

**What the app counts** (`src/lib/coach/timeline.ts`, on the device, never saved):
- *Lately:* today and yesterday, with what came up and how many hard moments fit no pattern.
- *Moving:* a pattern that came up at least twice more, or twice less, in the last 7 days than in the 7 before. Said only if he wrote in both.
- *Weeks:* up to eight, each with good, tough, what came up most, and how long hard things stayed open.

**What Gemini gets** in the evening request: 14 days instead of 7, split into "today and yesterday, these decide" and "earlier, background only"; the counts above; and the summary of his last week, if every entry it came from may still be sent and he has said "That's me" to every thought in it. What he writes before 4 am belongs to the evening before. The plan is marked as background: an old problem that has not come up lately is not brought back. No new kind of request, the same Yes, the same hiding of names.

**What it writes.** Two more fields: `feel`, a good feeling from the app's list, and `remember`, one thing from his own days. Without Gemini both come from the app, as before.

**A skipped evening.** When the app is on the screen in the morning, and the card is missing or something was written after it was made, the app asks once more. It waits at most four seconds, then shows its own card, which does not change while he reads it. A later answer is there when he comes back, or in "For today". At most three tries for the same entries, ten minutes apart.

**Where it comes from.** One line under the morning card: "From 3 entries yesterday and 9 in the two weeks before. The newest count most."

**What he sees:** "How I'm changing" in Growth.
- *14 days:* one column a day, good above the line and tough below it. Under it one day in words, today first: good, tough, and what he felt. A touch picks another day.
- *More lately, less lately:* what is moving.
- How long hard things stay open, and how often he met one calmly, next to the two weeks before. What made it lighter stays in "What helps me".
- *Week by week:* one line each, four weeks first. A tap shows what Gemini noticed that week.

It takes the place of "How long it stays with me". Sorting in "What keeps coming up" follows the number shown.

## Part 2: reminders

- Switching reminders on also switches repeats on: again after 10 minutes, twice. Only if he has never chosen, and it can be changed or switched off right there.
- A repeat is the same message as the first one. It does not stay on the screen by itself: on a Mac, Chrome needs a second permission for that kind, and without it nothing would show at all. A closed browser gets only the newest message, so that would lose every one of them. (Changed after the review.)
- A reminder waits until the next one is due, at most three hours. So it comes when the Mac wakes up or Chrome opens.
- In a browser that has to be running, Me says so, and how to get reminders with it closed: Safari, File, Add to Dock.

## Ways considered

| | For | Against |
|---|---|---|
| **Count on the device, Gemini only finds words (chosen)** | Right numbers, works offline, a deleted entry is gone from the profile too | Gemini knows older weeks only as counts and one summary |
| Gemini keeps a written profile and rewrites it daily | Richer words | It drifts, repeats its own mistakes, and would keep what he deleted |
| Send everything each time | Nothing is lost | His whole diary goes to a free service every day |

For the morning: asking after each entry would be ready sooner, but sends the same words five times a day.

## Not in here

- A sound that rings until he reacts. A web app can't do that. The Clock app can.
- More than two repeats. The database allows two, and more teaches him to swipe them away.
- What he wrote in the first version. He chose to start clean.
- No database change.
