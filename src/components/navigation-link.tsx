"use client";

import Link from "next/link";
import type { ComponentProps } from "react";

type Props = Omit<ComponentProps<typeof Link>, "href" | "onNavigate"> & {
  href: string;
};

export function NavigationLink({ href, ...props }: Props) {
  return (
    <Link
      {...props}
      href={href}
      onNavigate={(event) => {
        // Next handles page changes and anchors, but keeps the offset on repeat visits.
        if (href === window.location.pathname + window.location.search) {
          event.preventDefault();
          if (window.location.hash) window.history.pushState(null, "", href);
          window.scrollTo({ top: 0, behavior: "instant" });
        }
      }}
    />
  );
}
