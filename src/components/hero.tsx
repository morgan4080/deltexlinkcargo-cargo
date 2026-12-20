"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import port from "../../assets/port.jpg";
import air from "../../assets/air-cargo.jpg";
import storage from "../../assets/storage.jpg";
import { RouteForm } from "./route-form";
import { Icon } from "./icon";
import { BackgroundRipple } from "./background-ripple";
import "./hero.css";

const slides = [
  {
    theme: "sea",
    photo: port,
    alt: "Container ship docked alongside port cranes",
    label: "Sea freight",
    tag: "UK & China to Kenya",
    title: ["One contact", "from pickup", "to delivery."],
    text: "Ship cartons or pallets by sea. We coordinate collection in the UK or China, customs clearance and delivery in Kenya.",
    link: "Explore shipping routes",
    href: "#destinations",
  },
  {
    theme: "air",
    photo: air,
    alt: "Cargo waiting beside an aircraft",
    label: "Air freight",
    tag: "Time-sensitive air freight",
    title: ["A faster route", "to Kenya", "by air."],
    text: "Need stock or spare parts in a hurry? We’ll compare flights from the UK and China and quote your delivery to Kenya.",
    link: "Explore air freight",
    href: "/services/air-freight",
  },
  {
    theme: "source",
    photo: storage,
    alt: "Worker between rows of pallet racks",
    label: "Sourcing",
    tag: "Product sourcing",
    title: ["Send a link.", "We’ll handle", "the rest."],
    text: "Found a product in the UK or China? Share the listing and quantity. We’ll check availability and quote the cost to Kenya.",
    link: "Request sourcing",
    href: "/sourcing",
  },
] as const;

function Accent({ theme }: { theme: string }) {
  if (theme === "sea") {
    return (
      <svg aria-hidden="true" viewBox="0 0 360 18" preserveAspectRatio="none">
        <path d="M-120 9 Q-90 1 -60 9 T0 9 T60 9 T120 9 T180 9 T240 9 T300 9 T360 9" />
      </svg>
    );
  }
  return theme === "air" ? (
    <svg aria-hidden="true" viewBox="0 0 250 80">
      <path d="M3 76 Q145 76 222 22" strokeDasharray="5 8" />
      <path d="M248 1 231 44 227 21 204 19Z" fill="currentColor" />
    </svg>
  ) : (
    <svg aria-hidden="true" viewBox="0 0 300 24">
      <path d="M3 19Q106 -3 292 8Q197 7 82 21" />
    </svg>
  );
}

export function Hero({ aog }: { aog?: string }) {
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

  return (
    <section
      className="hero showcase"
      data-paused={paused}
      aria-roledescription="carousel"
      aria-label="Shipping and sourcing"
    >
      <BackgroundRipple />
      {slides.map(({ theme, photo, alt }, index) => (
        <div
          className="scene"
          data-tone={theme}
          key={theme}
          data-active={slide === index}
          aria-hidden={slide !== index}
        >
          <Image src={photo} alt={alt} sizes="100vw" preload={index === 0} />
        </div>
      ))}
      <div className="intro wrap">
        <div className="stories">
          {slides.map(({ theme, tag, title, text, href, link }, index) => (
            <article key={theme} data-tone={theme} inert={slide !== index}>
              <div className="tag">{tag}</div>
              <h1>
                <span>{title[0]}</span> <span>{title[1]}</span>{" "}
                <em className={theme === "sea" ? "delivery" : undefined}>
                  {title[2]}
                  <Accent theme={theme} />
                </em>
              </h1>
              <p>{text}</p>
              <Link
                className="explore"
                href={href}
                onFocus={() => setPaused(true)}
              >
                {link} <Icon name="diagonal" />
              </Link>
              {aog && (
                <a href={"tel:" + aog} onFocus={() => setPaused(true)}>
                  24/7 AOG support · {aog}
                </a>
              )}
            </article>
          ))}
        </div>
        <RouteForm />
        <div
          className="gallery"
          data-tone={slides[slide].theme}
          role="group"
          aria-label="Freight gallery"
        >
          <button aria-label="Previous photograph" onClick={() => move(-1)}>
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
          <button aria-label="Next photograph" onClick={() => move(1)}>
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
