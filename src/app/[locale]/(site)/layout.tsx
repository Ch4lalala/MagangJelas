import { SiteFooter } from "@/components/site-footer";
import { SiteMenu } from "@/components/site-menu";

export default function SiteLayout({ children }: LayoutProps<"/[locale]">) {
  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <SiteMenu />
      <div className="flex min-w-0 flex-1 flex-col">
        {children}
        <SiteFooter />
      </div>
    </div>
  );
}
