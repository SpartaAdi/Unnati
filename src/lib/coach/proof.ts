/** What he feared next to what happened, from his own answers. Looked up each time, so a deleted entry is gone from it. */
import type { RecordOf } from "../records";
import type { Pattern } from "./playbook";

type Situation = RecordOf<"situations">;
type Check = RecordOf<"mood_checks">;

/** Every fear that he answered, the newest first. None from an entry that is private or gone. */
export function proofs(situations: Situation[], checks: Check[]): Situation[] {
  const seen = new Set(checks.filter((c) => !c.is_private).map((c) => c.id));
  return situations
    .filter((s) => s.feared?.trim() && s.came_true && s.closed_at && !s.is_private && (!s.mood_check_id || seen.has(s.mood_check_id)))
    .sort((a, b) => Date.parse(b.closed_at!) - Date.parse(a.closed_at!));
}

/** The one to show when he hesitates: it went differently, if any did, and was about the same thing, if possible. */
export function proofFor(all: Situation[], checks: Check[], pattern?: Pattern | null): Situation | undefined {
  const about = new Map(checks.map((c) => [c.id, c.review?.pattern]));
  const told = all.filter((s) => s.outcome?.trim());
  const other = told.filter((s) => s.came_true !== "yes");
  return other.find((s) => pattern && about.get(s.mood_check_id ?? "") === pattern) ?? other[0] ?? told[0];
}

const times = (n: number) => (n === 1 ? "once" : `${n} times`);
const ONE = { no: "It didn't go as feared.", partly: "It went partly as feared.", yes: "It went as feared." };

/** "Did it anyway 7 times. It went as feared once." Always all of them, also those that went badly. */
export function proofLine(all: Situation[]): string {
  const count = (answer: Situation["came_true"]) => all.filter((s) => s.came_true === answer).length;
  const [yes, partly] = [count("yes"), count("partly")];
  const how =
    all.length === 1
      ? ONE[all[0].came_true!]
      : yes
        ? `It went as feared ${times(yes)}${partly ? `, partly ${times(partly)}` : ""}.`
        : partly
          ? `It went partly as feared ${times(partly)}.`
          : "It never went as feared.";
  return `Did it anyway ${times(all.length)}. ${how}`;
}
