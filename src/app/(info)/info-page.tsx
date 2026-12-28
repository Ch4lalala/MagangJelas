import type { ReactNode } from "react";

export const cardStyle =
  "rounded-card border border-line bg-panel px-5 lg:px-7";

export const contactEmail = (
  <a href="mailto:magangjelas@gmail.com" className="underline">
    magangjelas@gmail.com
  </a>
);

export function InfoPage({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children: ReactNode;
}) {
  return (
    <main className="flex flex-1 flex-col gap-6 px-4 pt-6 pb-16 lg:px-10 lg:pt-10">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-[32px]/9 font-extrabold tracking-tight lg:text-screen">
          {title}
        </h1>
        <p className="text-ink-muted">{text}</p>
      </div>
      {children}
    </main>
  );
}

export function Explanation({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-subtitle">{title}</h2>
      <p>{children}</p>
    </section>
  );
}
