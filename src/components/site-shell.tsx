import type { ReactNode } from "react";
import { SkillInvite } from "@/app/(web)/skill-invite";
import { listOwnedSkills } from "@/db/profile";
import { getUser } from "@/lib/auth";
import { logError } from "@/lib/log-error";
import { MessagesProvider } from "./messages";
import { PageArea } from "./page-area";
import { SiteFooter } from "./site-footer";
import { SiteMenu } from "./site-menu";

export async function SiteShell({ children }: { children: ReactNode }) {
  const user = await getUser();
  const ownedSkills =
    user &&
    (await listOwnedSkills(user.id).catch((error) => {
      logError("Keahlian di profil gagal dibaca", error);
      return [];
    }));

  return (
    <div className="flex min-h-dvh flex-col max-lg:pb-16 lg:flex-row">
      <SiteMenu />
      <div className="flex min-w-0 flex-1 flex-col">
        <MessagesProvider>
          <PageArea
            account={
              user
                ? [user.name, user.email].filter(Boolean).join(", ")
                : undefined
            }
            invite={user && !ownedSkills ? <SkillInvite /> : null}
          >
            {children}
          </PageArea>
        </MessagesProvider>
        <SiteFooter />
      </div>
    </div>
  );
}
