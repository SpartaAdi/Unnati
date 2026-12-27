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
- **A feeling of his own** (27 December 2026, asked for in the first design and lost in this one): "+ Add your own" after the last feeling, also where he corrects an entry. At most 40 characters. The four he uses most come first, then the rest of the ten, then up to ten of his own. They are looked up in his entries, so there is no list to store, and a word goes when its last entry goes. Gemini never gets it.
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

## 7. Reminders

**What he gets**
- Four a day at most: 10 am, 2 pm and 6 pm ("Mood Check"), and 9 pm ("Close the day"). He can change the times. They are the same times Today uses.
- A check-in is skipped if he wrote anything in the 90 minutes before it. The evening is skipped only if the day is already closed. A reminder that is more than 30 minutes late is dropped.
- The lock screen never shows a feeling or his words. A tap opens the box, or Today in the evening. If he is in the middle of writing, a tap changes nothing.
- Each device is switched on by itself, in Me. Switching on sends one straight away, so he sees it work.
- Repeats are off. He can choose 5, 10 or 15 minutes, once or twice.
- No badge on the icon. A red number for things still open would remind him all day of what the app helps him put down.

**How it works**
- Supabase's timer calls one small Supabase function every 5 minutes. The function works out what is due, claims it so it can never go twice, and sends it to every device.
- The function gets times only: when he last wrote and which evenings are closed. Never words, sides, feelings, or whether an entry is private.
- An ordinary push message for all devices, shown by the app's worker. The worker first clears the older banner, because iPhone does not replace banners by itself (WebKit bugs 258922 and 319860, both open in 2026).
- If Apple or Google drops a device's address, the app gets a new one the next time he opens it.
- Both keys are made by the database and the function on first use, and kept in Supabase Vault. Nobody copies a key.
- The sender's contact address is the app's web address, not his email.

**Considered and not chosen**
- Vercel Schedules: on the free plan at most every 15 minutes, up to 15 minutes late, and Vercel would need the key that opens the whole database.
- Supabase's timer calling the app on Vercel (the 2026-12-22 design): the preview is behind Vercel's login, so it could only be tried after launch, and it needs the same key.
- The phone reminding by itself: web apps cannot schedule notifications.
- Declarative Web Push: the system could show it without the worker, but in Safari a tap then loads the page and closes the box he is writing in (read in WebKit's source, 2026-12-23).

A 2024 study (jmir.org/2024/1/e50275) found that neither the number of check-ins a day nor their length changed how many people completed. Four short ones is a choice for calm, not a finding.

## 8. Not built

Lexicon training on other people's text, on-device language models (not available to iPhone web apps), chat with Gemini, and streaks of any kind that can be lost.
