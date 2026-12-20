"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

export function FadingBar({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const bar = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const element = bar.current!;
    let previous = -1;
    function update() {
      // Update only the background, without re-rendering the navigation on scroll.
      const progress = Math.min(1, Math.max(0, window.scrollY / 96));
      if (progress === previous) return;
      previous = progress;
      element.style.setProperty("--bar-opacity", String(progress));
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  return (
    <header ref={bar} className={"fading-bar " + className}>
      {children}
    </header>
  );
}
