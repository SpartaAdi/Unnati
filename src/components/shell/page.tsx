/** The frame shared by Blueprint, Trends and Me. */
export function Page({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-6 pb-8 pt-[calc(env(safe-area-inset-top)+40px)] lg:px-14 lg:pt-12">
      <h1 className="text-[34px] font-bold leading-tight lg:text-5xl">{title}</h1>
      <div className="mt-6">{children}</div>
    </div>
  );
}
