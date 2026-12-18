"use client";

import { useEffect, useRef } from "react";

type Wave = { x: number; y: number; start: number };
const lifetime = 1150;
const spacing = 16;

type Variant = "hero" | "mist" | "contours";
type Point = { x: number; y: number };

// Sample the original SVG once so the animated lines follow the resting artwork.
function sampleContours(section: HTMLElement) {
  return Array.from(
    section.querySelectorAll<SVGPathElement>(".chart path"),
    (path) => {
      const length = path.getTotalLength();
      return Array.from({ length: 161 }, (_, i) => {
        const { x, y } = path.getPointAtLength((length * i) / 160);
        return { x: x / 1440, y: y / 820 + 0.1 };
      });
    },
  );
}

export function BackgroundRipple({ variant = "hero" }: { variant?: Variant }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const section = canvas?.parentElement;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !section || !ctx) return;

    const motion = matchMedia(
      "(any-hover: hover) and (prefers-reduced-motion: no-preference) and (forced-colors: none)",
    );
    const colors = getComputedStyle(section);
    const mist = variant === "mist";
    const tone = colors.getPropertyValue(mist ? "--ink" : "--lilac");
    let contours: Point[][] | undefined;
    const scarlet = colors.getPropertyValue("--scarlet").trim();
    let waves: Wave[] = [];
    let frame = 0;
    let width = 0;
    let height = 0;

    const reset = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      waves = [];
      canvas.removeAttribute("data-active");
      canvas.width = 0;
    };

    const project = (x: number, y: number, now: number) => {
      let elevation = 0;
      let light = 0;
      for (const wave of waves) {
        const dx = x - wave.x;
        const dy = y - wave.y;
        if (Math.abs(dx) > 400 || Math.abs(dy) > 400) continue;
        const age = Math.max(0, now - wave.start) / lifetime;
        const offset = Math.sqrt(dx * dx + dy * dy) - age * 280;
        if (Math.abs(offset) > 120) continue;
        const envelope =
          Math.min(1, age * 14) *
          (1 - age) ** 2 *
          Math.exp(-(offset ** 2) / 5200);
        const crest = Math.cos(offset * 0.054);
        elevation += envelope * crest;
        light += envelope * (0.55 + 0.45 * crest);
      }

      // Project a tilted height field, keeping overlapping crests bounded.
      const z = 14 * Math.tanh(elevation);
      const scale = 900 / (900 - z);
      const px = width / 2 + (x - width / 2) * scale;
      const py = height / 2 + (y - height / 2 - z * 0.72) * scale;
      const glow = Math.tanh(light);

      return { px, py, glow, scale };
    };

    const drawContours = (now: number) => {
      contours ??= sampleContours(section);
      ctx.lineWidth = Math.max(0.6, (0.8 * height) / 820);
      for (const line of contours) {
        ctx.beginPath();
        const tint = ctx.createLinearGradient(0, 0, width, 0);
        let lit = false;
        for (const point of line) {
          const { px, py, glow } = project(
            point.x * width,
            point.y * height,
            now,
          );
          ctx.lineTo(px, py);
          lit ||= glow > 0.01;
          const alpha = Math.round(glow * 150)
            .toString(16)
            .padStart(2, "0");
          tint.addColorStop(
            Math.min(1, Math.max(0, px / width)),
            scarlet + alpha,
          );
        }
        ctx.strokeStyle = tone;
        ctx.globalAlpha = 0.16;
        ctx.stroke();
        if (lit) {
          ctx.globalAlpha = 1;
          ctx.strokeStyle = tint;
          ctx.stroke();
        }
      }
    };

    const draw = (now: number) => {
      waves = waves.filter((wave) => now - wave.start < lifetime);
      if (!waves.length) return reset();

      ctx.clearRect(0, 0, width, height);
      if (variant === "contours") {
        drawContours(now);
      } else {
        // Match the resting CSS grid and its 125-degree diagonal fade.
        const span = width * 0.819 + height * 0.574;
        for (let y = spacing / 2; y < height; y += spacing) {
          for (let x = spacing / 2; x < width; x += spacing) {
            const t = (x * 0.819 + y * 0.574) / span;
            const base = mist
              ? 1
              : Math.max(0, 1 - t / 0.34, (t - 0.65) / 0.35);
            const { px, py, glow, scale } = project(x, y, now);
            if (base + glow < 0.01) continue;
            ctx.beginPath();
            ctx.arc(px, py, (0.93 + glow * 0.85) * scale, 0, Math.PI * 2);
            ctx.globalAlpha = base * (mist ? 0.098 : 0.267) + glow * 0.17;
            ctx.fillStyle = tone;
            ctx.fill();
            if (glow > 0.01) {
              ctx.globalAlpha = glow * (mist ? 0.57 : 0.8);
              ctx.fillStyle = scarlet;
              ctx.fill();
            }
          }
        }
      }
      if (!canvas.hasAttribute("data-active")) canvas.dataset.active = "";
      frame = requestAnimationFrame(draw);
    };

    const move = (event: PointerEvent) => {
      if (!motion.matches || event.pointerType !== "mouse") return;
      const start = performance.now();
      const last = waves.at(-1);
      if (last && start - last.start < 85) return;
      const rect = section.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      if (last && Math.hypot(x - last.x, y - last.y) < 6) return;
      waves.push({ x, y, start });
      if (frame) return;
      width = section.clientWidth;
      height = section.clientHeight;
      const ratio = Math.min(
        devicePixelRatio,
        1.5,
        Math.sqrt(4000000 / (width * height)),
      );
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      frame = requestAnimationFrame(draw);
    };

    section.addEventListener("pointermove", move);
    motion.addEventListener("change", reset);
    const observer = new ResizeObserver(() => {
      if (
        frame &&
        (width !== section.clientWidth || height !== section.clientHeight)
      )
        reset();
    });
    observer.observe(section);
    return () => {
      reset();
      section.removeEventListener("pointermove", move);
      motion.removeEventListener("change", reset);
      observer.disconnect();
    };
  }, [variant]);

  return <canvas ref={ref} className="background-ripple" aria-hidden="true" />;
}
