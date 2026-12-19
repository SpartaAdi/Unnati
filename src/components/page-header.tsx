import type { ReactNode } from "react";

interface PageHeaderProps {
  eyebrow: string;
  title: string;
  mode?: "live" | "preview";
  trailing?: ReactNode;
}

export function PageHeader({
  eyebrow,
  title,
  mode,
  trailing,
}: PageHeaderProps) {
  return (
    <header className="mb-5 flex items-start justify-between gap-3 pt-2">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
            {eyebrow}
          </p>
          {mode === "preview" && (
            <span className="rounded-full bg-amber-soft px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber">
              Preview
            </span>
          )}
        </div>
        <h1 className="mt-1 text-[28px] font-bold leading-tight tracking-tight text-ink">
          {title}
        </h1>
      </div>
      {trailing}
    </header>
  );
}
