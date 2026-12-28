import type { ReactNode } from "react";

export function LoginCard({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children: ReactNode;
}) {
  return (
    <div className="flex w-full max-w-[480px] flex-col gap-6 wrap-anywhere rounded-card border border-line bg-panel px-5 py-10 sm:px-10">
      <div className="flex flex-col gap-2">
        <h1 className="text-title">{title}</h1>
        <p className="text-ink-muted">{text}</p>
      </div>
      {children}
    </div>
  );
}
