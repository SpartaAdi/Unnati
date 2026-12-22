import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Unnati",
  description: "Steady inner evolution",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
