const running = new Map<string, { about: string; end: Promise<unknown> }>();

/**
 * One request of a kind at a time, because each one costs money. Asked again about the same, for example after he
 * closed the page and came back, it joins the one that is running. About something else, it waits for that one.
 */
export function oneAtATime<T>(kind: string, about: string, run: () => Promise<T>): Promise<T> {
  const now = running.get(kind);
  if (now?.about === about) return now.end as Promise<T>;
  const mine = { about, end: now ? now.end.then(run, run) : run() };
  running.set(kind, mine);
  const done = () => {
    if (running.get(kind) === mine) running.delete(kind);
  };
  mine.end.then(done, done);
  return mine.end;
}
