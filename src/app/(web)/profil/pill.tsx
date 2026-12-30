import type { ReactNode } from "react";

export const pillButtonStyle =
  "relative cursor-pointer rounded-full after:absolute after:-inset-3";

export function Pill({
  name,
  children,
}: {
  name: string;
  children: ReactNode;
}) {
  return (
    <li className="flex items-center gap-1.5 rounded-pill bg-cream py-[5px] pr-2 pl-3 text-small wrap-anywhere">
      {name}
      {children}
    </li>
  );
}
