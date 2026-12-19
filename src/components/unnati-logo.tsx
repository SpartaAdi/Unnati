interface UnnatiLogoProps {
  size?: number;
  className?: string;
}

/**
 * Unnati emblem — warm rising sun over grounded horizon arcs,
 * symbolizing steady upward inner evolution.
 */
export function UnnatiLogo({ size = 56, className = "" }: UnnatiLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      {/* Warm rounded tile */}
      <rect
        x="2"
        y="2"
        width="92"
        height="92"
        rx="28"
        className="fill-surface stroke-border-subtle"
        strokeWidth="2.5"
      />
      {/* Soft sky aura */}
      <circle cx="48" cy="46" r="24" fill="#F59E0B" fillOpacity="0.16" />
      {/* Rising warm sun */}
      <circle cx="48" cy="44" r="14" fill="#F59E0B" />
      {/* Ascending emerald growth curve (front hill) */}
      <path
        d="M18 65C26 52 40 49 52 57C61 63 70 59 78 46"
        stroke="#10B981"
        strokeWidth="7"
        strokeLinecap="round"
      />
      {/* Subtle grounded base arc */}
      <path
        d="M28 73C38 69 58 69 68 73"
        stroke="#6366F1"
        strokeWidth="5"
        strokeLinecap="round"
        strokeOpacity="0.85"
      />
    </svg>
  );
}
