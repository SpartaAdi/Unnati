export const dynamicParams = false;

export function generateStaticParams() {
  return ["", "today", "blueprint", "trends", "me", "pulse"].map((path) => ({
    tab: path ? [path] : [],
  }));
}

export default function Page() {
  return <h1>Unnati</h1>;
}
