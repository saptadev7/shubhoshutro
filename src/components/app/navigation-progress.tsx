"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Slim top progress bar that activates immediately on internal link clicks
 * so mobile taps feel instantaneous while the server renders the next route.
 */
export function NavigationProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams.toString()}`;
  const [pendingKey, setPendingKey] = useState<string | null>(null);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      const target = (event.target as HTMLElement | null)?.closest("a");
      if (!target) return;
      const href = target.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:") || target.target === "_blank") {
        return;
      }
      try {
        const url = new URL(href, window.location.origin);
        if (url.origin !== window.location.origin) return;
        const currentKey = `${window.location.pathname}?${window.location.search.replace(/^\?/, "")}`;
        const nextKey = `${url.pathname}?${url.searchParams.toString()}`;
        if (nextKey !== currentKey) {
          setPendingKey(currentKey);
        }
      } catch {
        // ignore invalid URLs
      }
    };

    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  if (pendingKey !== routeKey) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px] overflow-hidden bg-mustard-soft"
      aria-hidden
    >
      <div className="h-full w-1/2 animate-[pulse_0.8s_ease-in-out_infinite] bg-mustard shadow-[0_0_8px_#ffc400]" />
    </div>
  );
}
