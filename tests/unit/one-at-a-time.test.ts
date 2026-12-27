import { expect, it } from "vitest";
import { oneAtATime } from "@/lib/one-at-a-time";

const held = <T>() => {
  let give!: (value: T) => void;
  let fail!: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => ([give, fail] = [yes, no]));
  return { promise, give, fail };
};
const settle = () => new Promise((done) => setTimeout(done, 0));

it("the same question joins the one that is running, another one waits for it", async () => {
  const [first, second] = [held<string>(), held<string>()];
  const ran: string[] = [];
  const run = (name: string, wait: Promise<string>) => () => (ran.push(name), wait);
  const a = oneAtATime("lines", "x", run("a", first.promise));
  const same = oneAtATime("lines", "x", run("again", first.promise));
  const b = oneAtATime("lines", "y", run("b", second.promise));
  const joined = oneAtATime("lines", "y", run("b again", second.promise));
  const elsewhere = oneAtATime("plan", "x", async () => "plan");
  expect(await elsewhere).toBe("plan");
  expect(ran).toEqual(["a"]);
  first.give("A");
  expect(await Promise.all([a, same])).toEqual(["A", "A"]);
  await settle();
  expect(ran).toEqual(["a", "b"]);
  second.give("B");
  expect(await Promise.all([b, joined])).toEqual(["B", "B"]);
  expect(await oneAtATime("lines", "x", async () => "new")).toBe("new");
});

it("goes on after one that failed", async () => {
  const first = held<string>();
  const a = oneAtATime("lines", "x", () => first.promise);
  const b = oneAtATime("lines", "y", async () => "B");
  first.fail(new Error("no"));
  await expect(a).rejects.toThrow("no");
  expect(await b).toBe("B");
});
