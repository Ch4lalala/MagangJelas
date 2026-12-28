import { SiteShell } from "@/components/site-shell";

export default function JobsLayout({ children }: LayoutProps<"/">) {
  return <SiteShell isInJobs>{children}</SiteShell>;
}
