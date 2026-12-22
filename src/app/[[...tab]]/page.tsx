import { AppShell } from "@/components/shell/app-shell";
import { tabFromPath } from "@/lib/tabs";

export const dynamicParams = false;

export function generateStaticParams() {
  return ["", "today", "blueprint", "trends", "me", "pulse"].map((path) => ({
    tab: path ? [path] : [],
  }));
}

export default async function Page({ params }: { params: Promise<{ tab?: string[] }> }) {
  const { tab } = await params;
  return <AppShell initialTab={tabFromPath(`/${tab?.[0] ?? ""}`)} />;
}
