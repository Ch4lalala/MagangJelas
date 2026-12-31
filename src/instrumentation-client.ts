import type { NavigationStart } from "@/components/page-area";

export function onRouterTransitionStart(
  url: string,
  type: NavigationStart["type"],
) {
  window.dispatchEvent(
    new CustomEvent<NavigationStart>("navigation-start", {
      detail: { url, type },
    }),
  );
}
