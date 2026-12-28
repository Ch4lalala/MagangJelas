import type { ReactNode } from "react";
import { SiteFooter } from "./site-footer";
import { SiteMenu } from "./site-menu";

export function SiteShell({
  isInJobs = false,
  children,
}: {
  isInJobs?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <SiteMenu isInJobs={isInJobs} />
      <div className="flex min-w-0 flex-1 flex-col">
        {children}
        <SiteFooter />
      </div>
    </div>
  );
}
