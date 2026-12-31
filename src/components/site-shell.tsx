import type { ReactNode } from "react";
import { getUser } from "@/lib/auth";
import { MessagesProvider } from "./messages";
import { PageArea } from "./page-area";
import { SiteFooter } from "./site-footer";
import { SiteMenu } from "./site-menu";

export async function SiteShell({ children }: { children: ReactNode }) {
  const user = await getUser();

  return (
    <div className="flex min-h-dvh flex-col max-lg:pb-16 lg:flex-row">
      <SiteMenu />
      <div className="flex min-w-0 flex-1 flex-col">
        <MessagesProvider>
          <PageArea isLoggedIn={Boolean(user)}>{children}</PageArea>
        </MessagesProvider>
        <SiteFooter />
      </div>
    </div>
  );
}
