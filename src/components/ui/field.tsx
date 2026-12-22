import { useId } from "react";

export const FIELD = "mt-2 min-h-12 w-full rounded-[20px] bg-soft px-5 text-[17px] text-ink";

export function Field({ label, ...props }: React.ComponentProps<"input"> & { label: string }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block font-semibold">
        {label}
      </label>
      <input id={id} className={FIELD} {...props} />
    </div>
  );
}
