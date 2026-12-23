/** A name on the left and a few words on the right. Goes inside a `dl`. `short`: every name fits in less room on iPhone. */
export const Line = ({ name, short, children }: { name: string; short?: boolean; children: React.ReactNode }) => (
  <div className={`grid gap-x-4 ${short ? "grid-cols-[4.5rem_1fr] max-lg:gap-x-3 lg:grid-cols-[6.5rem_1fr]" : "grid-cols-[6.5rem_1fr]"}`}>
    <dt className="pt-0.5 text-[15px] text-muted">{name}</dt>
    <dd className="min-w-0 break-words">{children}</dd>
  </div>
);
