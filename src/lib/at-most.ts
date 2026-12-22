/** Waits for the work, but no longer than this. The work itself carries on. */
export function atMost(ms: number, work: Promise<unknown>): Promise<unknown> {
  return Promise.race([work, new Promise((done) => setTimeout(done, ms))]);
}
