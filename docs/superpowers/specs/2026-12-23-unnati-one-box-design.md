# Unnati: one box (design revision)

Status: approved for building by the owner on 2026-12-23 ("figure out some effective method to do this, and then you can start building the loop").
Changes sections 3 to 7 of `2026-12-22-unnati-rebuild-design.md`. Everything not mentioned here still stands: the purpose, the anti-goals, Horizon, local-first saving, safety, privacy.

## 1. What the owner asked for

1. Free Gemini only. No billing, no credits spent.
2. Rethink function, features, screens, navigation, simplicity and structure to 2026 standards.
3. Work out his words with arithmetic first, then give Gemini a summary.

## 2. The method: read on the device, summarise for Gemini

Google may use what free-tier requests contain, human reviewers may read it, and its terms say not to submit personal information. So **his words never leave for Google.** Sorting them on the device is what makes the free tier usable.

```
his words -> safety check -> reader (scores) -> playbook (what to do) -> saved
                                                      |
                                     counts and labels only, once an evening
                                                      v
                                                   Gemini -> one focus, one note
```

| Step | How | Cost |
|---|---|---|
| **Reader** | English, Hinglish and Hindi phrase lists, plus word weights learned from 2,272 invented sentences (56 KB). "Very" adds, "not" flips, words after "but" count more. If nothing is clear the app asks. | 0 |
| **Learns his words** | His own corrections only, never the app's guesses. One correction is enough for nearly the same words. A name needs two. | 0 |
| **Playbook** | Each pattern has one question, two calm sentences, one action, and one "if this, then that" plan. | 0 |
| **What helps him** | Each step and choice is ranked by (times it helped + 1) / (times tried + 2). Untried ones start at a half, so they still get a turn. | 0 |
| **Tomorrow** | The pattern with the most weight in 14 days, where weight fades 15% a day, picks tomorrow's focus. | 0 |
| **Gemini** | One request an evening with counts and labels. It returns a focus and one note. If it fails, the arithmetic's version stands. | Free tier |

**How well it reads**, measured on 120 sentences it never learned from: its first guess at the pattern is right or equally fair 69% of the time, wrong 11%, and otherwise it asks. The right one is among its first three 93% of the time. It guessed good or tough correctly only 73% of the time, so it does not guess that: the button that saves says it.

**What this gives up:** Gemini cannot react to the details of a story, so its notes are less personal than if it read the words. The in-the-moment help comes from the playbook. If billing is ever turned on, sending words could be added as a choice.

**Why "if this, then that" is the main output:** it is the best-supported technique found for this problem. A 2025 review of 642 tests found small-to-medium effects (0.27 to 0.66), a 2012 one found 0.53 to 0.91 for emotions. It is also the podcast's "same situation, new behaviour" in a form that can be practised.

## 3. Ten patterns

Unfair, Not heard, Off plan, Kept it in, Replaying, A comment stung, Self-doubt, Too much, Tense, Worried. The first five are the owner's own words about what stays with him.

"Same situation, new behaviour" is detected too: a pattern plus words such as "stayed calm" or "told him" is offered as a win.

## 4. One box

`+` opens one page: **What's on your mind?** Good, hard or unfinished; he does not choose a tool first. The two save buttons are **Good** and **Tough**, so how it felt is never guessed. Then the app shows what it understood in one line, with one tap to correct it, and offers one next step.

- **Good:** saved, nothing more to do.
- **Hard:** a 30-second body step when it is strong; then Say it, Do one thing or Let it go, with the one that works best for him first.
- **Unclear:** "What was it about?" with the three likeliest patterns.
- **In a hurry:** Good or Tough, one feeling, done. Three taps, no typing.
- **Danger:** human help, no coaching, as before. Checked in every text box, not only this one. "Talk to someone" is always there in the tough flow and in Me, because a word list misses some.

Mood Check, Clear it and One good thing are no longer separate tools. The three check-in times stay.

## 5. Three places

| Place | Holds |
|---|---|
| **Today** | The skyline, one card for this time of day, what is still open, today's entries |
| **Growth** | The 30-day plan, what keeps coming up, what helps, wins, past days |
| **Me** | Appearance, time zone, what Gemini gets, sign out |

Blueprint and Trends are merged into Growth: both answered "how am I doing?", and each alone was mostly empty.

**iPhone:** a floating bar with the three places, and a separate round `+` beside it under the right thumb. **Mac:** the sidebar with one button, "Write", and the shortcut N.

## 6. Setup in a minute

The 6 to 8 question interview is replaced: on the free tier those answers could be read by strangers. Instead: four sliders, "What stays with you most?" (pick up to three patterns), and the 30-day plan is made on the device from the playbook. Every line can be edited. Setup is offered, never forced.

## 7. Reminders (next plan)

- Declarative Web Push (Safari 18.4 and later): the phone shows the notification even if the app's worker is asleep. The older kind stays as a fallback.
- Three check-ins and one evening. A reminder is skipped if he wrote in the last 90 minutes.
- The lock screen shows no feelings. A tap opens the box. iPhone web apps cannot have reply buttons inside a notification.
- The icon's badge shows how many things are still open.

A 2024 study found that the number of check-ins a day did not change how many people completed, but longer ones were completed less. So: keep four, keep each one short.

## 8. Not built

Lexicon training on other people's text, on-device language models (not available to iPhone web apps), chat with Gemini, and streaks of any kind that can be lost.
