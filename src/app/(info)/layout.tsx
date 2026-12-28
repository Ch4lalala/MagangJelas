import { SiteShell } from "@/components/site-shell";

export default function InfoLayout({ children }: LayoutProps<"/">) {
  return <SiteShell>{children}</SiteShell>;
}
