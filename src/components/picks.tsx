"use client";
import { flushSync } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useShipment } from "./shipment";
import { listingPath } from "@/lib/commerce";
import { Icon } from "./icon";

type PickItem = {
  id: string;
  name: string;
  category: string;
  imported: boolean;
  price: number | null;
  photo?: string;
  origin?: string;
};
export function Picks({ items }: { items: PickItem[] }) {
  const { format } = useShipment();
  const [category, filter] = useState("");
  const [position, setPosition] = useState(0);
  const [paused, pause] = useState(false);
  const [hover, hold] = useState(false);
  const [visible, display] = useState(false);
  const [columns, resize] = useState(4);
  const track = useRef<HTMLDivElement>(null);
  const start = useRef(0);
  const busy = useRef(false);
  const products = items.filter((p) => !category || p.category === category);
  const count = products.length,
    loop = count > columns;
  useEffect(() => {
    const narrow = matchMedia("(max-width:1023px)"),
      reduced = matchMedia("(prefers-reduced-motion:reduce)");
    const sync = () => resize(narrow.matches ? 2 : 4);
    const motion = () => pause(reduced.matches);
    sync();
    motion();
    const observer = new IntersectionObserver(([e]) =>
      display(e.isIntersecting),
    );
    observer.observe(track.current!);
    narrow.addEventListener("change", sync);
    reduced.addEventListener("change", motion);
    return () => {
      observer.disconnect();
      narrow.removeEventListener("change", sync);
      reduced.removeEventListener("change", motion);
    };
  }, []);
  function move(step: number) {
    const el = track.current;
    if (!loop || !el || busy.current) return;
    const shift =
      el.children[1].getBoundingClientRect().left -
      el.children[0].getBoundingClientRect().left;
    busy.current = true;
    const animation = el.animate(
      [
        { transform: "translateX(0)" },
        { transform: "translateX(" + -step * shift + "px)" },
      ],
      {
        duration: matchMedia("(prefers-reduced-motion:reduce)").matches
          ? 0
          : 510,
        easing: "cubic-bezier(.22,.72,.26,1)",
      },
    );
    animation.onfinish = () => {
      busy.current = false;
      flushSync(() => setPosition((i) => (i + step + count) % count));
    };
  }
  useEffect(() => {
    if (paused || hover || !visible || !loop) return;
    const timer = setTimeout(() => move(1), 4500);
    return () => clearTimeout(timer);
  });
  const cards = loop
    ? Array.from(
        { length: columns + 2 },
        (_, i) => products[(position + i - 1 + count) % count],
      )
    : products;
  return (
    <div
      className="pick-browser"
      role="region"
      aria-label="Marketplace picks"
      aria-roledescription="carousel"
    >
      <div className="pick-tools">
        <div className="pick-tabs" role="group" aria-label="Product categories">
          {[
            "",
            ...Array.from(new Set(items.map((p) => p.category))).sort(),
          ].map((c) => (
            <button
              type="button"
              key={c}
              aria-pressed={category === c}
              onClick={(e) => {
                track.current?.getAnimations().forEach((a) => a.cancel());
                busy.current = false;
                filter(c);
                setPosition(0);
                e.currentTarget.scrollIntoView({
                  inline: "nearest",
                  block: "nearest",
                });
              }}
            >
              {c || "All"}
            </button>
          ))}
        </div>
        <div className="pick-controls">
          <button
            type="button"
            aria-label="Previous products"
            disabled={!loop}
            onClick={() => move(-1)}
          >
            <Icon name="left" />
          </button>
          <button
            type="button"
            aria-label={paused ? "Play products" : "Pause products"}
            disabled={!loop}
            onClick={() => pause(!paused)}
          >
            {paused ? "▶" : "Ⅱ"}
          </button>
          <button
            type="button"
            aria-label="Next products"
            disabled={!loop}
            onClick={() => move(1)}
          >
            <Icon name="arrow" />
          </button>
        </div>
      </div>
      <div
        className="pick-window"
        onMouseEnter={() => hold(true)}
        onMouseLeave={() => hold(false)}
        onFocus={() => pause(true)}
        onTouchStart={(e) => {
          start.current = e.touches[0].clientX;
          hold(true);
        }}
        onTouchCancel={() => hold(false)}
        onTouchEnd={(e) => {
          hold(false);
          const delta = e.changedTouches[0].clientX - start.current;
          if (Math.abs(delta) > 45) move(delta < 0 ? 1 : -1);
        }}
      >
        <div ref={track} className="picks" data-loop={loop}>
          {cards.map((item, i) => (
            <Link
              key={
                item.id +
                (loop && count === columns + 1 && i === cards.length - 1
                  ? "-next"
                  : "")
              }
              prefetch={false}
              inert={loop && (i === 0 || i === cards.length - 1)}
              href={listingPath(item.id)}
            >
              <div>
                {item.photo ? (
                  <Image src={item.photo} alt="" unoptimized fill />
                ) : (
                  <Icon name="Specialist" />
                )}
                <small>{item.category}</small>
              </div>
              <strong>{item.name}</strong>
              <span>
                {item.price === null
                  ? "Price on request"
                  : item.imported
                    ? "From "
                    : ""}
                {item.price !== null &&
                  format(
                    item.price,
                    item.imported
                      ? "KES"
                      : item.origin === "China"
                        ? "CNY"
                        : "GBP",
                  )}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
