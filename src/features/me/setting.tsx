import { useId } from "react";

/** One part of Me. A thin line above it, and on a wide screen its name on the left and the setting on the right. */
export function Setting({
  title,
  hint,
  labelFor,
  children,
}: {
  title: string;
  hint?: string;
  /** The one field in here, when the title is its label. */
  labelFor?: string;
  children: React.ReactNode;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={labelFor ? undefined : id}
      className="grid gap-x-14 gap-y-4 border-t border-line py-9 first:border-t-0 first:pt-0 lg:grid-cols-[17rem_minmax(0,36rem)] lg:py-10"
    >
      <div>
        <h2 id={id} className="text-xl font-semibold">
          {labelFor ? <label htmlFor={labelFor}>{title}</label> : title}
        </h2>
        {hint && <p className="mt-1 text-[15px] text-muted">{hint}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
