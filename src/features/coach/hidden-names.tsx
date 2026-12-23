"use client";

import { useId, useState } from "react";
import { Icon } from "@/components/shell/icons";
import { Button } from "@/components/ui/button";
import { FIELD } from "@/components/ui/field";
import { soundsUnsafe } from "@/lib/coach/safety";
import { useSettings, useStore } from "@/lib/data-provider";
import { useHelp } from "@/lib/help-context";

/** The database keeps at most this many. */
const MOST = 200;
const LONG = 80;

/** Adds names to his list, or takes one off. */
export function useHiddenNames() {
  const { hiddenNames, change } = useSettings();
  const { all } = useStore();
  const now = () => all("app_settings")[0]?.hidden_names ?? [];
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
  return {
    names: hiddenNames,
    add: async (typed: string) => {
      const list = [...now()];
      for (const part of typed.split(/[,;\n]/)) {
        const name = part.trim().replace(/\s+/g, " ").slice(0, LONG);
        if (/[\p{L}\p{N}]/u.test(name) && !list.some((n) => same(n, name)) && list.length < MOST) list.push(name);
      }
      if (list.length > now().length) await change({ hidden_names: list });
    },
    remove: (name: string) => change({ hidden_names: now().filter((n) => n !== name) }),
  };
}

export function HiddenNames() {
  const id = useId();
  const help = useHelp();
  const { names, add, remove } = useHiddenNames();
  const [typed, setTyped] = useState("");
  // Also when he moves on without pressing Add, so that a name he typed is never left out.
  const take = async () => {
    const words = typed.trim();
    if (!words) return;
    setTyped("");
    await (soundsUnsafe(words) ? help.keep(words) : add(words));
  };
  return (
    <div>
      <label htmlFor={id} className="block font-semibold">
        Names to always hide
      </label>
      <p id={`${id}hint`} className="mt-1 text-[15px] text-muted">
        People, firms, clients. Best for names you write in small letters or in Hindi.
      </p>
      <div className="flex items-end gap-2.5">
        <input
          id={id}
          value={typed}
          aria-describedby={`${id}hint`}
          autoComplete="off"
          onChange={(e) => setTyped(e.target.value)}
          onBlur={take}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
            e.preventDefault();
            void take();
          }}
          className={`${FIELD} min-w-0`}
        />
        <Button variant="quiet" onClick={take}>
          Add
        </Button>
      </div>
      {names.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2.5">
          {names.map((name) => (
            <li key={name} className="flex min-h-11 max-w-full items-center rounded-3xl bg-soft pl-5">
              <span className="min-w-0 break-words py-2">{name}</span>
              <button
                type="button"
                aria-label={`Remove ${name}`}
                onClick={() => remove(name)}
                className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted"
              >
                <Icon name="close" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
