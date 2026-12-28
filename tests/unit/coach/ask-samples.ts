import type { Answers, AskOf, Kind, Known } from "@/lib/coach/asks";
import { digest } from "@/lib/coach/digest";
import { check } from "./make";

export const known: Known = {
  digest: digest({ checks: [check({}, { pattern: "unheard" })], situations: [], sprint: null, date: "2026-12-21" }),
  plan: ["If someone cuts me off, I finish my point."],
  missed: [{ pattern: "unfair", way: "let_go" }],
  lifted: [{ activity: "walk", helped: 3, tried: 4 }],
  noticed: "Being cut off sets it off, mostly in long meetings.",
  about: "I say yes too fast, and then I regret it. My sister lives next door.",
  areas: { scores: { health: 3, relationships: 6, career: 5, money: 6 }, before: { health: 4, relationships: 6, career: 5, money: 6 }, days: { health: 2 } },
  levels: [
    { ability: "speak_up", level: 2, focus: true },
    { ability: "calm", level: 3, focus: true, care: true },
    { ability: "body", level: 1 },
  ],
  traits: {
    scores: { outgoing: 3.5, warm: 4, disciplined: 2, calm: 2.5, curious: 4.25 },
    before: { outgoing: 3.5, warm: 4, disciplined: 1.5, calm: 2.5, curious: 4.25 },
    goals: ["disciplined"],
  },
  tasks: [
    { when: "yesterday", task: "Call the school before noon.", said: "small" },
    { when: "2 days ago", task: "Tidy the desk.", said: null },
  ],
  feared: [{ when: "2 days ago, morning", feared: "They will say no to the price.", came: "no", went: "They asked for a second call." }],
};
const scores = { health: 5, relationships: 6, career: 7, money: 8 };
export const ASKS: { [K in Kind]: AskOf<K> } = {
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
  speed: { kind: "speed", lines: [{ when: "today, morning", side: "tough", feeling: "Left out", text: "Rahul was cold." }], known },
  talk: { kind: "talk", lines: [], known, skipped: ["What do you earn?"], left: 9 },
  profile: { kind: "profile", lines: [{ when: "today, morning", side: "tough", feeling: "Low", text: "Rahul was cold." }], known },
  month: { kind: "month", scores, lines: [], known },
  sunday: {
    kind: "sunday",
    page: 2,
    area: "health",
    said: [1],
    lines: [
      { when: "yesterday, evening", side: "tough", feeling: "Low", text: "At home nobody asked what I thought." },
      { when: "20 days ago, evening", side: "good", feeling: "Calm", text: "Slept well.", asked: { question: "What helped?", answer: "No screen." } },
    ],
    known: { ...known, told: [{ question: "How was your week?", answer: "Loud." }] },
  },
  review: {
    kind: "review",
    said: [],
    pair: true,
    lines: [{ when: "today, morning", side: "tough", feeling: "Low", text: "Rahul was cold." }],
    known: { ...known, profile: [{ part: "now", line: "You teach maths.", sure: true }] },
  },
  message: { kind: "message", text: "I told you twice already. Send it today.", known },
};

export const ANSWERS: Answers = {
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
    habit: "You went quiet and took it home, as with your sister. This time one line the same day.",
    ask: "What did you want Rahul to know?",
  },
  good: { worked: "You said it the same day, in one line.", win: true, ask: "What made it easier this time?" },
  evening: {
    feel: "Grounded",
    remember: "You asked, and it was fine.",
    focus: "Tell Rahul one thing you liked about the meeting.",
    small: "Write the one line you would say.",
    emotion: "Frustrated",
    how: "Drop your shoulders before you answer.",
    note: "You spoke up sooner today. Keep that going.",
    activity: "write",
    todo: "What did Rahul say, and what did you make of it?",
    proofs: [{ n: 1, ability: "speak_up", level: 3 }],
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
  month: {
    pillar: "relationships",
    result: "I say hard things the same day.",
    abilities: [
      {
        ability: "speak_up",
        level: 2,
        why: "You told your sister three days later.",
        how: "If I notice I'm keeping something in, I say one calm line the same day.",
        belief: "If I speak up, people will think less of me.",
        instead: "One calm line makes things clearer.",
        pattern: "held_back",
        activity: "prepare",
        todo: "Write the one line you kept in today, and when you will say it.",
      },
      {
        ability: "keep_going",
        level: 1,
        why: "You wait for the right Monday.",
        how: "If I miss a day, I do ten minutes the next day.",
        belief: "If it isn't perfect, it doesn't count.",
        instead: "Ten minutes count.",
        pattern: null,
        activity: "walk",
        todo: null,
      },
      {
        ability: "body",
        level: 2,
        why: null,
        how: "If the day gets full, I still walk home.",
        belief: "I'll rest when it's done.",
        instead: "Rest is part of getting it done.",
        pattern: "too_much",
        activity: "loosen",
        todo: null,
      },
    ],
    goals: ["disciplined"],
    focus: "Tell one person today what you liked.",
    small: "Write the line you would say.",
  },
  sunday: {
    questions: [
      { question: "Nobody asked what you thought. What did you want them to know?", about: { n: 1, words: "nobody asked what I thought" } },
      { question: "What has become of the early nights?", about: null },
    ],
  },
  review: {
    noticed: "You spoke up twice this week, sooner than before.",
    worked: "Saying one line the same day.",
    change: { ability: "speak_up", how: "If I'm cut off, I wait one breath and finish." },
    lines: [{ part: "now", line: "You sleep better without a screen.", more: null, from: [{ in: "entry", n: 1, words: "Rahul was cold" }] }],
    closed: [1],
    proofs: [{ n: 1, ability: "calm", level: 2 }],
    pair: { then: { in: "about", n: 1, words: "I say yes too fast" }, now: { in: "entry", n: 1, words: "Rahul was cold" } },
  },
  message: {
    sounds: "It may sound as if you have given up on them.",
    side: "They may not have seen that it was urgent.",
    first: "I still need the file today. Can you send it by four?",
    calmer: "Hi,\n\nI still need the file today. Can you send it by four?",
  },
};
