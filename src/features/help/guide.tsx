"use client";

import { useId, useState } from "react";
import { soundsUnsafe } from "@/lib/coach/safety";
import { find, GUIDE } from "@/lib/guide";
import type { Tab } from "@/lib/tabs";
import { TalkToSomeone } from "./help-provider";

/** What this page is for, and short answers. Nothing he types here is saved or sent. */
export function Guide({ tab }: { tab: Tab }) {
  const id = useId();
  const [asked, setAsked] = useState("");
  const unsafe = soundsUnsafe(asked);
  const found = unsafe ? [] : find(asked);
  return (
    <>
      <ul aria-label="This page" className="flex flex-col gap-3">
        {GUIDE[tab].map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <label htmlFor={id} className="mt-8 block font-semibold">
        Ask
      </label>
      <input
        id={id}
        type="search"
        autoComplete="off"
        placeholder="Reminders, points, Gemini"
        onChange={(event) => setAsked(event.target.value)}
        className="mt-2 min-h-12 w-full rounded-3xl bg-soft px-5 text-[17px] placeholder:text-muted"
      />
      {unsafe ? (
        <div role="alert" className="mt-5">
          <p className="font-semibold">Please don&apos;t stay alone with this.</p>
          <TalkToSomeone className="text-left" />
        </div>
      ) : found.length > 0 ? (
        <dl aria-label="Answers" className="mt-5 flex flex-col gap-5">
          {found.map(({ id: key, ask, answer }) => (
            <div key={key}>
              <dt className="font-semibold">{ask}</dt>
              <dd className="mt-0.5">{answer}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p role="status" className="mt-5 text-muted">
          {asked.trim().length > 2 ? "Nothing on that. Try one word, like reminder or points." : ""}
        </p>
      )}
    </>
  );
}
