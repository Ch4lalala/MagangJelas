import type { Metadata } from "next";
import { NotFoundMessage } from "@/components/not-found-message";
import { SiteShell } from "@/components/site-shell";

export const metadata: Metadata = {
  title: { absolute: "Halaman ini tidak ada | MagangJelas" },
};

export default function NotFound() {
  return (
    <SiteShell>
      <NotFoundMessage />
    </SiteShell>
  );
}
