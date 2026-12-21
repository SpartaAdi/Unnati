export interface PageGuide {
  pageTitle: string;
  infoTitle: string;
  bullets: string[];
}

export function getPageGuide(pathname: string): PageGuide {
  if (pathname.startsWith("/blueprint")) {
    return {
      pageTitle: "Blueprint",
      infoTitle: "Your 30-day direction",
      bullets: [
        "Stay locked onto one focus pillar for 30 days while protecting Health.",
        "Every Feeling Shift includes a concrete 30-sec step you can run immediately.",
        "Edit your 30-Day Rewire Plan anytime from the Me tab.",
      ],
    };
  }
  if (pathname.startsWith("/trends")) {
    return {
      pageTitle: "Trends",
      infoTitle: "Spot patterns gently",
      bullets: [
        "Watch your EQ score and positive mood ratio grow as mood checks add up.",
        "Re-score your 4 Life Pillars every Sunday in your Weekly Review.",
        "Charts appear automatically once there is enough real data to plot.",
      ],
    };
  }
  if (pathname.startsWith("/me/reminders")) {
    return {
      pageTitle: "Reminders",
      infoTitle: "Multi-device reminders",
      bullets: [
        "Enable push separately on your iPhone and Mac so both ring together.",
        "Keep 4–6 calm check-in slots spaced through your day.",
        "Checking in immediately pauses any pending follow-up pings for that slot.",
      ],
    };
  }
  if (pathname.startsWith("/me")) {
    return {
      pageTitle: "Me",
      infoTitle: "Your personal dossier",
      bullets: [
        "Read your strengths, top 3 patterns, root beliefs, and blind spots anytime.",
        "Edit your 30-Day Rewire Plan whenever real life shifts.",
        "Switch Light/Dark theme, replay the App Tour, and manage devices under Settings.",
      ],
    };
  }
  return {
    pageTitle: "Today",
    infoTitle: "Your calm daily space",
    bullets: [
      "Only one habit opens at a time based on the time of day.",
      "Log a Mood Check with a 3-hour reflection anytime for instant insight.",
      "Edit Today's 1 Focus with the pencil icon whenever you want a custom rule.",
    ],
  };
}
