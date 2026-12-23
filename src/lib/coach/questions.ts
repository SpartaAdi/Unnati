/** One a day to sit with, in the quiet minutes. There is nothing to write and no right answer. */
import type { LocalDate } from "../day";

export const QUESTIONS = [
  "What would I do today if I had nothing to prove?",
  "Which conversation am I putting off, and what is its first sentence?",
  "What do people come to me for?",
  "Where did I give more than I had to, and was it worth it?",
  "What would this look like if it were easy?",
  "Who did I judge too fast this week?",
  "What am I carrying that isn't mine?",
  "What did I learn from the last thing that went wrong?",
  "What would I ask for if I knew they would say yes?",
  "Which rule of mine no longer helps me?",
  "What would a calm person do with my hardest hour today?",
  "Who has it harder than I think?",
  "What do I want my team to feel when I leave the room?",
  "What did I do last year that felt impossible the year before?",
  "What am I trying to control that will go its own way?",
  "When did I last change my mind, and what changed it?",
  "What would I say to someone new in my job?",
  "Which part of my work do I enjoy even when nobody sees it?",
  "What could go right this week?",
  "Where do I say yes when I mean no?",
  "What do I want to be known for at home?",
  "Which small thing would make tomorrow lighter?",
  "Who should I thank, and for what exactly?",
  "What is a fact here, and what have I added?",
  "What would I do with this market if it were the one I had chosen?",
  "Which feeling visits me most, and what does it want?",
  "What have I stopped noticing that is good?",
  "How do I want to answer the next time I'm interrupted?",
  "What is enough for today?",
  "What would I regret not having said?",
];

export const questionFor = (day: LocalDate): string => QUESTIONS[Math.floor(Date.parse(day) / 86_400_000) % QUESTIONS.length];
