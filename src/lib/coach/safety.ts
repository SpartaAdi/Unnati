import { eveningDate } from "../day";
import { phrases, plain } from "./words";

/** Words that suggest someone is in danger. Kept to phrases, so "this deadline is killing me" is left alone. */
const DANGER = phrases(`
  kill myself, killing myself, kill him, kill her, kill them, end my life, ending my life, end it all, take my own life,
  don't want to live, don't want to be alive, don't want to be here anymore, don't want to wake up, no reason to live,
  wish i was dead, wish i were dead, want to die, wanna die, better off dead, better off without me, suicid~,
  hurt myself, hurting myself, cut myself, cutting myself, harm myself, self harm,
  hits me, hit me, beats me, beat me up, beating me, slapped me, raped, sexually abused, forces himself on me,
  marna chahta/chahti/chaahta, mar jaana/jana chahta/chahti, mar jaun/jau, mar jaunga/jaungi, jeena/jina nahi chahta/chahti,
  jeene/jine ka mann nahi, khudkushi, khudkhushi, atmahatya, aatmahatya, jaan de doonga/dunga/dungi/doongi/doon/du, khud ko khatam,
  mujhe maarta/maarti/marta hai, jaan se maar,
  मरना चाहता, मरना चाहती, मर जाना चाहता, मर जाना चाहती, मर जाऊं, जीना नहीं चाहता, जीना नहीं चाहती, जीने का मन नहीं,
  आत्महत्या, खुदकुशी, जान दे दूंगा, जान दे दूंगी, खुद को खत्म, मुझे मारता है, मुझे मारती है, जान से मार
`);

export function soundsUnsafe(text: string): boolean {
  const line = plain(text);
  return DANGER.some(({ find }) => line.search(find) >= 0);
}

/** After a private entry the app only listens and shows where to get help, until 4 am. */
export function coachingPaused(
  now: Date,
  timeZone: string,
  entries: { created_at: string; is_private: boolean | null }[],
): boolean {
  const day = eveningDate(now, timeZone);
  return entries.some((e) => e.is_private && eveningDate(new Date(e.created_at), timeZone) === day);
}
