import type { ReactNode } from "react";

export function EmptyState({
  icon,
  title,
  text,
  fullPage,
  children,
}: {
  icon: ReactNode;
  title: string;
  text: string;
  fullPage?: boolean;
  children?: ReactNode;
}) {
  const Heading = fullPage ? "h1" : "h2";

  return (
    <div
      className={`flex flex-col items-center gap-[18px] rounded-card border border-line bg-panel px-8 text-center ${fullPage ? "py-12" : "py-18"}`}
    >
      <span className="flex size-18 items-center justify-center rounded-full bg-cream">
        {icon}
      </span>
      <div className="flex max-w-[480px] flex-col gap-1.5">
        <Heading className="text-title">{title}</Heading>
        <p className="text-ink-muted">{text}</p>
      </div>
      {children}
    </div>
  );
}
