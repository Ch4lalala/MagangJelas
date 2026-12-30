import type { ReactNode } from "react";
import { MessagesProvider } from "./messages";
import { SiteFooter } from "./site-footer";
import { SiteMenu } from "./site-menu";

export function SiteShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col max-lg:pb-16 lg:flex-row">
      <SiteMenu />
      <div className="flex min-w-0 flex-1 flex-col">
        <MessagesProvider>{children}</MessagesProvider>
        <SiteFooter />
      </div>
    </div>
  );
}
