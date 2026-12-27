/** How full something is, 0 to 1. The number itself always stands next to it in words. */
export function Bar({ share, className = "" }: { share: number; className?: string }) {
  return (
    <div aria-hidden="true" className={`h-2 overflow-hidden rounded-full bg-soft ${className}`}>
      <div className="h-full rounded-full bg-good" style={{ width: `${Math.min(1, Math.max(0, share)) * 100}%` }} />
    </div>
  );
}
