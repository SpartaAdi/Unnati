import type { Answers, AskOf, Kind, Known } from "@/lib/coach/asks";
import { digest } from "@/lib/coach/digest";
import { check } from "./make";

export const known: Known = {
  digest: digest({ checks: [check({}, { pattern: "unheard" })], situations: [], sprint: null, date: "2026-12-21" }),
  plan: ["If someone cuts me off, I finish my point."],
  missed: [{ pattern: "unfair", way: "let_go" }],
  practice: { key: "walk", done: false },
  lifted: [{ activity: "walk", helped: 3, tried: 4 }],
  mine: [{ pattern: "held_back", thought: "If I speak up, they think less of me." }],
  noticed: "Being cut off sets it off, mostly in long meetings.",
  about: "I say yes too fast, and then I regret it. My sister lives next door.",
  areas: { scores: { health: 3, relationships: 6, career: 5, money: 6 }, before: { health: 4, relationships: 6, career: 5, money: 6 }, days: { health: 2 } },
  feared: [{ when: "2 days ago, morning", feared: "They will say no to the price.", came: "no", went: "They asked for a second call." }],
};
const scores = { health: 5, relationships: 6, career: 7, money: 8 };
const told = [{ question: "What do you want to change?", answer: "I keep things in." }];

export const ASKS: { [K in Kind]: AskOf<K> } = {
  question: { kind: "question", scores, told },
  plan: { kind: "plan", scores, told },
  tough: { kind: "tough", text: "Rahul cut me off twice.", feeling: "Frustrated", pattern: "unheard", known },
  good: { kind: "good", text: "I said it calmly to Rahul.", feeling: null, pattern: null, known },
  evening: {
    kind: "evening",
    lines: [
      { when: "today, morning", side: "tough", feeling: "Low", text: "Rahul was cold.", went: "I asked. It was fine." },
      { when: "3 days ago, night", side: "good", feeling: null, text: "Tea at home." },
    ],
    known,
  },
  week: {
    kind: "week",
    lines: [
      { when: "yesterday, evening", side: "tough", feeling: "Low", text: "At home nobody asked what I thought.", about: "unheard" },
      { when: "2 days ago, evening", side: "good", feeling: "Calm", text: "Slept well.", about: null },
    ],
    known,
    explain: ["unheard"],
    told: [{ question: "When did you first feel this?", answer: "In my first job." }],
    refused: [{ pattern: "unheard", thought: "Nobody likes me." }],
  },
  speed: { kind: "speed", lines: [{ when: "today, morning", side: "tough", feeling: "Left out", text: "Rahul was cold." }], known },
  talk: { kind: "talk", lines: [], known, skipped: ["What do you earn?"], left: 9 },
  profile: { kind: "profile", lines: [{ when: "today, morning", side: "tough", feeling: "Low", text: "Rahul was cold." }], known },
};

export const ANSWERS: Answers = {
  question: { question: "What do you tell yourself when that happens?" },
  plan: {
    pillar: "relationships",
    result: "I say hard things the same day.",
    plans: [
      {
        pattern: "held_back",
        how: "If I notice I'm keeping something in, I say one calm line the same day.",
        belief: "If I speak up, people will think less of me.",
        instead: "One calm line makes things clearer.",
        activity: "prepare",
        todo: "Write the one line you kept in today, and when you will say it.",
      },
    ],
    practice: "same_day",
    focus: "If a talk stays with me, I say one line before dinner.",
  },
  tough: {
    feeling: "Frustrated",
    under: "You wanted your work to count.",
    fact: "Rahul spoke while you were speaking, twice.",
    story: "That your view does not matter to them.",
    now: "breath",
    way: "say",
    words: "Rahul, let me finish this point, then I want your view.",
    pattern: "unheard",
    activity: "breathe",
    todo: "Before you go back in, breathe out slowly and let the meeting go.",
  },
  good: { worked: "You said it the same day, in one line.", win: true },
  evening: {
    feel: "Grounded",
    remember: "You asked, and it was fine.",
    focus: "If someone cuts in, I finish my line.",
    emotion: "Frustrated",
    how: "Drop your shoulders before you answer.",
    practice: "breaths",
    note: "You spoke up sooner today. Keep that going.",
    activity: "write",
    todo: "What did Rahul say, and what did you make of it?",
  },
  week: {
    noticed: "Being cut off sets it off, and the thought under it may be that you don't count.",
    worked: "Saying one line the same day.",
    change: { pattern: "unheard", how: "If I'm cut off, I wait one breath and finish." },
    drives: [
      {
        pattern: "unheard",
        trigger: "Being cut off",
        thought: "If they don't agree, I failed.",
        does: "I go quiet, then replay it at home.",
        truer: "My job is to be clear. They can decide.",
        origin: { from: "line", n: 1, words: "nobody asked what I thought" },
      },
    ],
    question: "What did you need in that moment?",
  },
  talk: { questions: ["You say yes too fast. What happens in you right before the yes?", "What does your sister know about it?"] },
  profile: {
    lines: [
      { part: "people", line: "Your sister lives next door.", more: null, from: [{ in: "about", n: 1, words: "My sister lives next door" }] },
      {
        part: "drives",
        line: "If I say no, they will be let down.",
        more: { trigger: "Someone asks for a favour", does: "I say yes and regret it.", truer: "A clear no is kinder than a late one." },
        from: [{ in: "about", n: 1, words: "I say yes too fast" }],
      },
    ],
  },
  speed: { understood: ["You say yes too fast, and later you regret it.", "Walking makes it lighter.", "It seems that Rahul matters to you."] },
};
