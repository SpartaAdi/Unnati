import type { Metadata, Viewport } from "next";
import { Figtree, Literata, Mukta } from "next/font/google";
import { Theme } from "@/components/theme";
import { COVER_FIRST } from "@/lib/cover-first";
import { TOKENS } from "@/lib/tokens";
import "./globals.css";

/** What the app says. */
const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree" });
/** Headings, and what he says. */
const literata = Literata({ subsets: ["latin"], variable: "--font-literata" });
/** Hindi, in both. */
const mukta = Mukta({ subsets: ["devanagari"], weight: ["400", "600", "700"], variable: "--font-mukta", preload: false });

export const metadata: Metadata = {
  title: "Unnati",
  description: "Steady inner evolution",
  robots: { index: false, follow: false },
  icons: { icon: "/icons/icon.svg", apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Unnati", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: TOKENS.light.sky },
    { media: "(prefers-color-scheme: dark)", color: TOKENS.dark.sky },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${figtree.variable} ${literata.variable} ${mukta.variable}`} suppressHydrationWarning>
      <body className="font-sans">
        <script dangerouslySetInnerHTML={{ __html: COVER_FIRST }} />
        <Theme>{children}</Theme>
      </body>
    </html>
  );
}
