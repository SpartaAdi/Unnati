/** One thing that is on or off. */
export function Tick({ label, checked, onChange }: { label: string; checked: boolean; onChange(on: boolean): void }) {
  return (
    <label className="flex min-h-11 w-fit cursor-pointer items-center gap-3 font-semibold text-muted">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-5 shrink-0 accent-(--action)"
      />
      {label}
    </label>
  );
}
