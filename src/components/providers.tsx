"use client";

import type { ReactNode } from "react";
import { ThemeProvider } from "next-themes";
import { MotionConfig } from "framer-motion";
import { PrivacyProvider } from "@/components/privacy-provider";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <PrivacyProvider>
        <MotionConfig reducedMotion="user">{children}</MotionConfig>
      </PrivacyProvider>
    </ThemeProvider>
  );
}
