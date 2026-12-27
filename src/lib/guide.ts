import type { Tab } from "./tabs";

/** Three lines for each page. */
export const GUIDE: Record<Tab, [string, string, string]> = {
  today: [
    "Tap Good or Tough, or + to write. That is the whole check-in.",
    "The morning card comes from your last days. Yesterday counts most.",
    "In the evening, close the day. It sets up tomorrow.",
  ],
  growth: [
    "How I'm changing: your last 14 days, and week by week.",
    "What drives me: the thought behind what keeps coming up. Only you decide if it is true.",
    "Wins: the same old situation, handled in a new way.",
  ],
  me: [
    "My progress counts what you notice and do, never how you felt.",
    "Reminders and Gemini are switched on here, and off again.",
    "Everything you wrote is yours. Take a copy any time.",
  ],
};

interface Answer {
  id: string;
  ask: string;
  answer: string;
  /** Other words he might use. */
  also: string;
}

export const ANSWERS: Answer[] = [
  {
    id: "good-tough",
    ask: "What do Good and Tough do?",
    answer: "Both save what you wrote. Good closes the box. Tough stays and helps you with it.",
    also: "button mood check feeling write",
  },
  {
    id: "own-feeling",
    ask: "Can I add my own feeling?",
    answer: "Yes. Tap Good or Tough with an empty box, then + Add your own. It stays in the list as long as one of your entries has it. The four you use most come first. Google never gets a feeling you add.",
    also: "add options plus sign emotion emotions other custom list missing choose",
  },
  {
    id: "choices",
    ask: "What are Say it, Do one thing and Let it go?",
    answer: "Three ways out of something tough. Say it to the person, do one small thing yourself, or put it down. What you want to say or do stays open in Today until it is done.",
    also: "choice open list situation release",
  },
  {
    id: "message",
    ask: "Can it help me answer a message?",
    answer: "Yes. Paste the message into the box, add what bothers you, and tap Tough. Say it then gives you calm words to copy.",
    also: "reply email chat whatsapp slack tense paste rewrite help",
  },
  {
    id: "focus",
    ask: "Where do my morning card and focus come from?",
    answer: "From what you wrote: the last two days count most, the two weeks before less. The focus you set in the evening always wins. Tap Edit next to For today to change it.",
    also: "today edit suggestion change read based feel remember yesterday",
  },
  {
    id: "practice",
    ask: "What is the practice?",
    answer: "One small habit for the day, done in passing, like two slow breaths before you reply. Tap Did it when it's done.",
    also: "exercise did it habit",
  },
  {
    id: "activities",
    ask: "What does To do or To feel better mean?",
    answer: "Something for 5 to 20 minutes that does you good, picked for what you wrote: a walk, writing it out, slow breathing. Afterwards say if it got lighter. What helps you comes first next time.",
    also: "activity activities journal journaling tips steps exercise walk practical feel better lighter do it now",
  },
  {
    id: "evening",
    ask: "What is Close the day?",
    answer: "Two minutes in the evening: how today went, one good thing, and tomorrow's focus. It waits until 4 am.",
    also: "evening night gratitude tomorrow",
  },
  {
    id: "moment",
    ask: "What is Take a moment?",
    answer: "30 seconds of slow breathing before a meeting, then what you fear about it if you like. Or 5 to 15 quiet minutes with a question.",
    also: "breathe breathing calm meeting timer quiet pause sit",
  },
  {
    id: "dictate",
    ask: "Can I speak instead of typing?",
    answer: "Yes. Use Wispr Flow or the microphone on your keyboard. English, Hindi or a mix.",
    also: "wispr flow voice dictate dictation speech microphone hindi hinglish language",
  },
  {
    id: "delete",
    ask: "How do I change or delete an entry?",
    answer: "Tap the entry. You can edit the words there, or delete it. Deleted is gone on every device.",
    also: "edit remove erase entries",
  },
  {
    id: "private",
    ask: "What is a private entry?",
    answer: "If your words sound like danger, the entry is marked private. It is never counted and never sent, and there is no advice until 4 am.",
    also: "danger secret safe",
  },
  {
    id: "gemini-reads",
    ask: "What does Gemini get from me?",
    answer: "What you wrote after your Yes in Me, and your plan, counts and confirmed thoughts. Names, contacts and amounts are hidden first. Never a private entry, or one you keep here.",
    also: "google read reads sent share privacy goes ai see",
  },
  {
    id: "gemini-off",
    ask: "How do I stop Gemini?",
    answer: "In Me, under Gemini, tap Turn off. Nothing is sent from then on. Earlier replies stay until you delete the entry.",
    also: "google switch disable turn off ai",
  },
  {
    id: "keep-here",
    ask: "What does Keep this one here do?",
    answer: "Gemini never gets that entry. It still counts in your own numbers.",
    also: "tick box dont send",
  },
  {
    id: "names",
    ask: "How do I hide a name?",
    answer: "In Me, under Gemini, add it to Names to always hide. There you also see your latest entry the way Google gets it.",
    also: "google client company person people hidden",
  },
  {
    id: "drives",
    ask: "What is What drives me?",
    answer: "A thought that may stand behind what keeps coming up. That's me keeps it, Not me drops it for good.",
    also: "belief beliefs pattern why trigger root deep",
  },
  {
    id: "changing",
    ask: "How do I see how I'm changing?",
    answer: "In Growth. Good and tough for 14 days, what comes up more or less, how soon you close hard things, and each week in one line. It is counted from your entries, so a deleted one is gone there too.",
    also: "profile timeline time record change improving improve better trend history chart",
  },
  {
    id: "week",
    ask: "What is Your week?",
    answer: "From Sunday evening: what came up, what helped, and one thing to change. It is in Growth.",
    also: "weekly review sunday",
  },
  {
    id: "plan",
    ask: "How do my 30 days work?",
    answer: "One area for 30 days, with one line to use each time an old situation comes back, and something that does you good after it. You can edit it or start again any time.",
    also: "plan sprint area pillar setup",
  },
  {
    id: "areas",
    ask: "How do I see if my health or career gets better?",
    answer: "In Growth, under My four areas. Score them once a week, from Sunday evening, and count one real thing for the area of your plan, like the days you exercised. These are your own numbers. The app measures nothing.",
    also: "score relationships money life improve improving hrcm four areas progress",
  },
  {
    id: "after-30",
    ask: "What happens after 30 days?",
    answer: "You score the four areas again and see day 1 next to now. Then you plan the next 30 days.",
    also: "end finish done graduation next then",
  },
  {
    id: "fears",
    ask: "What do I think will go wrong?",
    answer: "Before you say or do something hard, write what you fear. Later say how it went. Next time you hesitate, you see both. That is how confidence grows.",
    also: "speak fear feared afraid scared confident confidence courage proof happened",
  },
  {
    id: "win",
    ask: "What is a win?",
    answer: "The same old situation, handled in a new way. The app asks if something was one, or you add it in Growth.",
    also: "wins vault proof success add",
  },
  {
    id: "points",
    ask: "How do points work?",
    answer: "You get them for noticing and doing, the same for good and tough. The list is in Me, under How points work.",
    also: "xp score earn progress",
  },
  {
    id: "levels",
    ask: "What are the levels for?",
    answer: "They show how far you have come. Nothing is locked behind them, and they never go down for a break.",
    also: "level unlock xp progress",
  },
  {
    id: "full-week",
    ask: "What is a full week?",
    answer: "A week with five days here. Two days off cost nothing.",
    also: "streak days showed up break missed",
  },
  {
    id: "eq",
    ask: "What is the EQ score?",
    answer: "Four parts from your last 14 days: how often you check in, how soon hard things are closed, whether you did what you chose, and wins. It is a count, not a test.",
    also: "emotional intelligence number awareness recovery expression reframing",
  },
  {
    id: "hard-times",
    ask: "What does When it gets hard show?",
    answer: "Your tough moments of the last 30 days, by weekday and time of day. Use it to plan a calmer hour.",
    also: "heatmap grid times hours weekday",
  },
  {
    id: "reminder-times",
    ask: "How do I change my reminder times?",
    answer: "In Me, under Reminders. You set three check-ins and the evening, and how often a missed one comes again.",
    also: "reminders notification notifications clock set again nudge repeat alarm",
  },
  {
    id: "reminder-missing",
    ask: "Why did a reminder not come?",
    answer: "It is skipped if you wrote in the 90 minutes before. If not, check that Me says On for this device. On a Mac, Chrome has to be running. In Safari, choose File, then Add to Dock: there they come with everything closed.",
    also: "reminders notification notifications coming missing late skipped arrive mac chrome closed dock",
  },
  {
    id: "reminder-iphone",
    ask: "How do I get reminders on my iPhone?",
    answer: "In Safari tap Share, then Add to Home Screen. Open Unnati from there, then switch reminders on in Me.",
    also: "reminder notification phone install home screen ios",
  },
  {
    id: "offline",
    ask: "Does it work offline?",
    answer: "Yes. It saves on this device first and syncs when you are online again. Only Gemini and reminders need the internet.",
    also: "internet connection network sync without",
  },
  {
    id: "eye",
    ask: "What does the eye do?",
    answer: "It covers the page, so nobody can read along. It stays covered on this device until you tap Show.",
    also: "cover hide screen blur peek shield",
  },
  {
    id: "export",
    ask: "How do I take a copy of everything?",
    answer: "In Me, under My copy. One file to read, or one with all the data.",
    also: "export download backup data save file",
  },
  {
    id: "look",
    ask: "How do I switch to dark?",
    answer: "In Me, under Appearance: Light, Dark, or the same as your device.",
    also: "mode light theme colour appearance night",
  },
  {
    id: "time-zone",
    ask: "What does the time zone change?",
    answer: "It decides which day an entry belongs to, and when reminders come. Change it in Me when you move, not for a short trip.",
    also: "travel singapore dubai clock country",
  },
  {
    id: "sign-out",
    ask: "What happens when I sign out?",
    answer: "This device forgets you, and its reminders stop. Your entries stay in your account.",
    also: "log logout signout leave account",
  },
];

/** Too common to say what he is after. */
const EMPTY = new Set(
  "a an and are be can did do does for from get happens happen how i if in is it its me my of on or the there this to was what when where which who why will with work works you your not".split(" "),
);
const words = (text: string) =>
  (text.toLowerCase().replace(/['’]/g, "").match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => !EMPTY.has(w) || w === "not");
/** The same word in another form: reminder and reminders, change and changed. */
const same = (a: string, b: string) => a === b || (Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a)));

const MOST = 3;
/** The answers that fit best, the best first. All of it on the device. */
export function find(asked: string): Answer[] {
  const looking = [...new Set(words(asked).filter((w) => w.length > 1))];
  if (!looking.length) return [];
  const rated = ANSWERS.map((entry) => {
    const title = words(entry.ask);
    const also = words(entry.also);
    const hits = looking.map((w) => (title.some((t) => same(t, w)) ? 3 : also.some((t) => same(t, w)) ? 2 : 0));
    return { entry, score: hits.reduce<number>((a, b) => a + b, 0) };
  }).filter((r) => r.score > 0);
  const best = Math.max(...rated.map((r) => r.score));
  return rated
    .filter((r) => r.score > best / 2)
    .sort((a, b) => b.score - a.score)
    .slice(0, MOST)
    .map((r) => r.entry);
}
