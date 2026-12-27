import type { ReactNode } from "react";

export function EmptyState({
  icon,
  title,
  text,
  children,
}: {
  icon: ReactNode;
  title: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-[18px] rounded-card border border-line bg-panel px-8 py-18 text-center">
      <span className="flex size-18 items-center justify-center rounded-full bg-cream">
        {icon}
      </span>
      <div className="flex max-w-[480px] flex-col gap-1.5">
        <h2 className="text-title">{title}</h2>
        <p className="text-ink-muted">{text}</p>
      </div>
      {children}
    </div>
  );
}
