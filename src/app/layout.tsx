import type { Metadata, Viewport } from "next";
import { Anek_Devanagari, Anek_Latin } from "next/font/google";
import { Theme } from "@/components/theme";
import { COVER_FIRST } from "@/lib/cover-first";
import { TOKENS } from "@/lib/tokens";
import "./globals.css";

const latin = Anek_Latin({ subsets: ["latin"], variable: "--font-anek-latin" });
const devanagari = Anek_Devanagari({
  subsets: ["devanagari"],
  variable: "--font-anek-devanagari",
  preload: false,
});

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
    <html lang="en" className={`${latin.variable} ${devanagari.variable}`} suppressHydrationWarning>
      <body className="font-sans">
        <script dangerouslySetInnerHTML={{ __html: COVER_FIRST }} />
        <Theme>{children}</Theme>
      </body>
    </html>
  );
}
