import type { Tab } from "./tabs";

/** Three lines for each page. */
export const GUIDE: Record<Tab, [string, string, string]> = {
  today: [
    "Tap Good or Tough, or + to write. That is the whole check-in.",
    "One thing to do each day. On a full day, the small version counts the same.",
    "In the evening, close the day. It sets up tomorrow.",
  ],
  growth: [
    "My levels: where you stand, and what the next step needs.",
    "My 30 days: the two things you work on now.",
    "Look closer: all the rest, one line each. Tap a line to open it.",
  ],
  me: [
    "My days counts when you were here, never how you felt.",
    "Who answers you, reminders and how it looks: all of that is set here.",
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
    id: "talk",
    ask: "What is Let me get to know you?",
    answer: "About ten questions, made from all you have told. Leave out what you like. Stop any time and go on days later, on any device. At the end you get your profile and your next 30 days.",
    also: "first talk start setup set begin interview question questions",
  },
  {
    id: "profile",
    ask: "What is My profile?",
    answer: "What the app knows about you. That's me keeps a line, Not me drops it for good. Tap a line for your own words behind it. Up to three lines can be new each evening, and it all goes along when you write.",
    also: "knows about me people strengths line lines record grow drives belief beliefs trigger",
  },
  {
    id: "profile-correct",
    ask: "How do I correct or add to my profile?",
    answer: "In Growth, open My profile. Tap a line to edit or delete it, Add for one of your own, or Tell me more to write freely. What you told me holds your answers.",
    also: "wrong missing change edit fix tell answers told",
  },
  {
    id: "good-tough",
    ask: "What do Good and Tough do?",
    answer: "Both save what you wrote. Good closes the box. Tough stays and helps you with it. A reply can ask one question back. Answer it only if you like.",
    also: "button mood check feeling write reply asks",
  },
  {
    id: "own-feeling",
    ask: "Can I add my own feeling?",
    answer: "Yes. Tap Good or Tough with an empty box, then + Add your own. It stays in the list as long as one of your entries has it. The four you use most come first.",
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
    ask: "Can it help me with a message or a hard talk?",
    answer: "Yes. In Today, tap Take a moment, then Before I say or send it. You see their side, how it may sound, and a calmer version to copy. It never becomes an entry.",
    also: "reply email chat whatsapp slack tense paste rewrite help before send sending sound sounds words",
  },
  {
    id: "focus",
    ask: "Where do my morning card and the one thing come from?",
    answer: "From what you wrote: the last two days count most, the two weeks before less. What you set in the evening always wins. Tap Edit next to For today to change it.",
    also: "focus task today edit suggestion change read based feel remember yesterday",
  },
  {
    id: "small",
    ask: "What is Small version today?",
    answer: "The same thing, small enough for a full day. It counts like the full one. After two days without either, the small one stands there first. A break costs nothing.",
    also: "tiny short busy time full habit did it skip",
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
    answer: "A few minutes in the evening: how it went with your one thing, the day, something good, and one thing for tomorrow. It waits until 4 am.",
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
    id: "journal",
    ask: "Can I bring in pages from my journal?",
    answer: "Yes, one at a time. Copy the page in the Journal app, tap +, then Paste from my journal. Pick its day and say if it was good or tough. It counts on that day, and an old page asks nothing of you.",
    also: "diary apple app import upload paste copy page pages past day old",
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
    id: "who",
    ask: "Who answers me, Claude or Gemini?",
    answer: "Claude, and Gemini when Claude's credit is used up. In Me, under Who answers, you can switch any time, or choose Nobody. Then nothing is sent until you pick one again.",
    also: "ai switch change use stop disable turn off",
  },
  {
    id: "who-reads",
    ask: "What do Claude and Gemini read?",
    answer: "All you write here, word for word, with your profile, plan, scores and counts. Only a private entry and one you keep here stay out. Neither remembers you, so the app sends along what it knows.",
    also: "google get gets sent share privacy goes ai see names hidden",
  },
  {
    id: "credit",
    ask: "How much of Claude's credit is left?",
    answer: "The counter is in Me, under Who answers. It adds up what each reply cost. If your billing page shows another number, tap Set it right.",
    also: "cost costs money dollars used up monthly billing 90 95 percent",
  },
  {
    id: "speed",
    ask: "What does Bring up to speed do?",
    answer: "Claude or Gemini reads all the app knows and shows a short check of what it understood. Correct it there. Your full text goes along with every entry, whoever answers. It can be 40,000 characters.",
    also: "about me myself tell context understand memory profile wrong",
  },
  {
    id: "keep-here",
    ask: "What does Keep this one here do?",
    answer: "Claude and Gemini never get that entry. It still counts in your own numbers.",
    also: "tick box dont send",
  },
  {
    id: "changing",
    ask: "How do I see how I'm changing?",
    answer: "In Growth, under Look closer. Good and tough for 14 days, what comes up more or less, and each week in one line. It is counted from your entries, so a deleted one is gone there too.",
    also: "profile timeline time record change improving improve better trend history chart",
  },
  {
    id: "sunday",
    ask: "What is Look back on your week?",
    answer: "Four short pages, from Sunday 10 am to Tuesday night: what worked, what didn't, where you stand, next week. Stop any time and go on later. In Growth, My weeks keeps what it added up to.",
    also: "weekly review sunday session weeks",
  },
  {
    id: "plan",
    ask: "How do my 30 days work?",
    answer: "One area for 30 days, made from all you told. You say where you stand, pick two things to work on, and get a line for each to use when it gets hard. Edit it or start again any time.",
    also: "plan sprint area pillar setup",
  },
  {
    id: "areas",
    ask: "How do I see if my health or career gets better?",
    answer: "In Growth, under Look closer. You score the four areas once a week, mostly in the look back on your week, and count one real thing, like the days you exercised. The app measures nothing.",
    also: "score relationships money life improve improving hrcm four areas progress",
  },
  {
    id: "after-30",
    ask: "What happens after 30 days?",
    answer: "You score the four areas again and see day 1 next to now, also for your levels. Then you plan the next 30 days.",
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
    answer: "The same old situation, handled in a new way. The app asks if something was one, or you add it in Growth, under Look closer.",
    also: "wins vault proof success add",
  },
  {
    id: "days",
    ask: "What does My days count?",
    answer: "Days you wrote something, and full weeks of five days or more. Both only grow: a break costs nothing, and how you felt never counts.",
    also: "points streak score earn lose xp progress showed",
  },
  {
    id: "levels",
    ask: "How do my levels work?",
    answer: "Five lines for each. You say which one fits you today. Three days that show the next line move you up, and a level never goes down. Tap No, that wasn't it if a moment doesn't fit.",
    also: "level up unlock attitude improve growing set myself",
  },
  {
    id: "full-week",
    ask: "What is a full week?",
    answer: "A week with five days here. Two days off cost nothing.",
    also: "streak days showed up break missed",
  },
  {
    id: "personality",
    ask: "What is How I see myself?",
    answer: "Twenty statements, one tap each, and five scales from them. It is your own view, not a type. Answer them again after 30 days and see what moved.",
    also: "personality type test traits character attitude big five statements scales",
  },
  {
    id: "hard-times",
    ask: "What does When it gets hard show?",
    answer: "Your tough moments of the last 30 days, by weekday and time of day. It is in Growth, under What keeps coming up. Use it to plan a calmer hour.",
    also: "heatmap grid times hours weekday",
  },
  {
    id: "reminder-times",
    ask: "How do I change my reminder times?",
    answer: "In Me, under Reminders. Change a time there, or tap the cross to remove a check-in. You can add it again later. The evening always stays: that is when Today closes the day.",
    also: "reminder reminders notification notifications clock set again nudge repeat alarm fewer less remove delete check-in check-ins checkin",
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
    answer: "Yes. It saves on this device first and syncs when you are online again. Only Claude, Gemini and reminders need the internet.",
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
