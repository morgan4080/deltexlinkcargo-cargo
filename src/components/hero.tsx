"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { BackgroundRipple } from "./background-ripple";
import { Icon } from "./icon";
import { StartList } from "./start-list";
import wholesale from "../../assets/wholesale.webp";
import market from "../../assets/market.webp";
import "./hero.css";

const slides = [
  {
    theme: "sea",
    label: "Sourcing",
    tag: "UK & China to Kenya",
    title: "You name it.",
    accent: "We source it.",
    description:
      "Tell us what you need, from an individual item to stock for your shop. We’ll check availability and quote delivery to Kenya in KES.",
    photo: null,
    alt: "Aptamil 1 First Infant Milk and Aptamil 2 Follow On Milk, 800 g packs",
    href: "",
    action: "",
  },
  {
    theme: "air",
    label: "Wholesale",
    tag: "Bulk orders & wholesale",
    title: "Buy in bulk.",
    accent: "Stock up.",
    description:
      "Browse full pallets and wholesale packs. Check minimum quantities and compare prices in KES before you order for delivery to Kenya.",
    photo: wholesale,
    alt: "Cartons secured with red straps on a pallet beside an open case of six bottles",
    href: "/marketplace?type=bulk",
    action: "Browse bulk products",
  },
  {
    theme: "market",
    label: "Marketplace",
    tag: "Singles & bulk lots",
    title: "For yourself",
    accent: "or your shop.",
    description:
      "Shop nutrition, wellness and everyday essentials. Compare delivery options and see the estimated total in Kenyan shillings.",
    photo: market,
    alt: "Sports nutrition pouch, gym towel and shaker",
    href: "/marketplace",
    action: "Browse marketplace",
  },
];
export function Hero() {
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setPaused(motion.matches);
    sync();
    motion.addEventListener("change", sync);
    return () => motion.removeEventListener("change", sync);
  }, []);

  const move = (step: number) =>
    setSlide((current) => (current + step + slides.length) % slides.length);

  const current = slides[slide];
  return (
    <section
      className="hero showcase"
      data-tone={current.theme}
      data-paused={paused}
      aria-roledescription="carousel"
      aria-label="Ways to shop"
    >
      <BackgroundRipple />
      <div className="wrap storefront">
        <div className="stories">
          {slides.map((item, i) => (
            <article key={item.theme} inert={i !== slide}>
              <div className="tag">{item.tag}</div>
              <h1>
                {item.title}{" "}
                <em className="delivery">
                  {item.accent}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 360 18"
                    preserveAspectRatio="none"
                  >
                    <path d="M-120 9 Q-90 1 -60 9 T0 9 T60 9 T120 9 T180 9 T240 9 T300 9 T360 9" />
                  </svg>
                </em>
              </h1>
              <p>{item.description}</p>
              {item.href ? (
                <Link
                  className="primary"
                  href={item.href}
                  onFocus={() => setPaused(true)}
                >
                  {item.action}
                  <Icon name="arrow" />
                </Link>
              ) : (
                <StartList onFocus={() => setPaused(true)} />
              )}
            </article>
          ))}
        </div>
        <div className="campaign">
          {slides.map(({ theme, photo, alt }, i) =>
            photo ? (
              <Image
                key={theme}
                src={photo}
                alt={alt}
                aria-hidden={slide !== i}
                sizes="(max-width: 900px) 94vw, 44vw"
              />
            ) : (
              <div
                key={theme}
                className="pack-scene"
                aria-hidden={slide !== i}
                role="img"
                aria-label={alt}
              >
                {[1, 2].map((n) => (
                  <Image
                    key={n}
                    alt=""
                    width={800}
                    height={800}
                    unoptimized
                    preload
                    src={"/aptamil/5-4-" + n + ".webp"}
                  />
                ))}
              </div>
            ),
          )}
          <div className="kenya-note">
            <Icon name="destination" />
            <div>
              <small>Deliver to</small>Kenya
            </div>
          </div>
        </div>
        <div
          className="gallery"
          data-tone={slides[slide].theme}
          role="group"
          aria-label="Shopping highlights"
        >
          <button aria-label="Previous slide" onClick={() => move(-1)}>
            <Icon name="left" />
          </button>
          <button
            aria-label={paused ? "Play slides" : "Pause slides"}
            onClick={() => setPaused(!paused)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                stroke="none"
                d={paused ? "M6 3L21 12L6 21Z" : "M6 4h4v16H6zM14 4h4v16h-4z"}
              />
            </svg>
          </button>
          <button aria-label="Next slide" onClick={() => move(1)}>
            <Icon name="arrow" />
          </button>
          <span aria-live={paused ? "polite" : "off"}>
            0{slide + 1} / 03 · {slides[slide].label}
            <i key={slide} aria-hidden="true" onAnimationEnd={() => move(1)} />
          </span>
        </div>
      </div>
    </section>
  );
}
