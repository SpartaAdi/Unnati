const LOOKS = {
  primary: "bg-action text-on-action",
  quiet: "bg-soft text-ink",
} as const;

export function Button({
  variant = "primary",
  className = "",
  ...props
}: React.ComponentProps<"button"> & { variant?: keyof typeof LOOKS }) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-12 items-center justify-center rounded-[28px] px-6 font-semibold transition-transform active:scale-[0.98] disabled:opacity-45 ${LOOKS[variant]} ${className}`}
      {...props}
    />
  );
}
