"use client";

import { useOnce } from "@/lib/use-once";

const LOOKS = {
  primary: "bg-action text-on-action",
  quiet: "bg-soft text-ink",
} as const;

export function Button({
  variant = "primary",
  className = "",
  onClick,
  ...props
}: React.ComponentProps<"button"> & { variant?: keyof typeof LOOKS }) {
  const press = useOnce(onClick);
  return (
    <button
      type="button"
      onClick={press}
      className={`inline-flex min-h-12 items-center justify-center rounded-[28px] px-6 font-semibold transition-transform active:scale-[0.98] disabled:opacity-45 ${LOOKS[variant]} ${className}`}
      {...props}
    />
  );
}
