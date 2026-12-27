/** Horizon colours. `globals.css` holds the same values; a test keeps them equal. */
export const TOKENS = {
  light: {
    sky: "#8FD0F2",
    far: "#5FB2D6",
    mid: "#2F86AE",
    ground: "#FFFFFF",
    ink: "#0D2B3A",
    muted: "#4C6875",
    action: "#0D4F70",
    onAction: "#FFFFFF",
    soft: "#EAF5FB",
    good: "#1B7FB0",
    tough: "#E4572E",
    sun: "#FFF3C4",
    line: "#E0E9EE",
  },
  dark: {
    sky: "#1D4B66",
    far: "#173E56",
    mid: "#123246",
    ground: "#0B2130",
    ink: "#EAF4F8",
    muted: "#9DB8C4",
    action: "#A8DDF5",
    onAction: "#08202D",
    soft: "#14323F",
    good: "#7CCBEF",
    tough: "#FF8A66",
    sun: "#F6D9C0",
    line: "#1C3A4A",
  },
} as const;

export type TokenName = keyof (typeof TOKENS)["light"];
