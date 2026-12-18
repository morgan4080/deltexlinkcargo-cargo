"use client";
import { useState, type ReactNode } from "react";
import Image from "next/image";
import port from "../../assets/port.jpg";
import road from "../../assets/road.jpg";
import storage from "../../assets/storage.jpg";
import { RouteForm } from "./route-form";
import { Icon } from "./icon";
import { BackgroundRipple } from "./background-ripple";

const photos = [
  [port, "Sea freight", "Container ship docked alongside port cranes"],
  [road, "Road freight", "Freight trucks travelling in the evening sun"],
  [storage, "Warehousing", "Worker between rows of pallet racks"],
] as const;

export function Hero({ children }: { children: ReactNode }) {
  const [slide, setSlide] = useState(0);
  const [src, label, alt] = photos[slide];
  return (
    <section className="hero">
      <BackgroundRipple />
      <div className="scenery">
        <Image src={src} alt={alt} sizes="100vw" preload={slide === 0} />
      </div>
      <div className="intro wrap">
        {children}
        <RouteForm />
        <div className="gallery" role="group" aria-label="Freight gallery">
          <button
            aria-label="Previous photograph"
            onClick={() =>
              setSlide((slide + photos.length - 1) % photos.length)
            }
          >
            <Icon name="left" />
          </button>
          <button
            aria-label="Next photograph"
            onClick={() => setSlide((slide + 1) % photos.length)}
          >
            <Icon name="arrow" />
          </button>
          <span aria-live="polite">
            {"0" + (slide + 1) + "   /   03   —   " + label}
          </span>
        </div>
      </div>
    </section>
  );
}
