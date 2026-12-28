import type { ReactNode } from "react";

export function EmptyState({
  icon,
  title,
  text,
  titleAs: Title = "h2",
  compact,
  children,
}: {
  icon: ReactNode;
  title: string;
  text: string;
  titleAs?: "h1" | "h2";
  compact?: boolean;
  children?: ReactNode;
}) {
  return (
    <div
      className={`flex flex-col items-center gap-[18px] rounded-card border border-line bg-panel px-8 text-center ${compact ? "py-12" : "py-18"}`}
    >
      <span className="flex size-18 items-center justify-center rounded-full bg-cream">
        {icon}
      </span>
      <div className="flex max-w-[480px] flex-col gap-1.5">
        <Title className="text-title">{title}</Title>
        <p className="text-ink-muted">{text}</p>
      </div>
      {children}
    </div>
  );
}
