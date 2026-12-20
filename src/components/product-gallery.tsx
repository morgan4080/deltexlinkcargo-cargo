"use client";
import Image from "next/image";
import { useState } from "react";
import type { Product } from "@/lib/commerce";
import { Icon } from "./icon";

function photos(p?: Product) {
  return p?.gallery ?? (p?.image ? [p.image] : []);
}
function Photo({ src, alt }: { src: string; alt: string }) {
  const [broken, setBroken] = useState(false);
  return broken ? (
    <small>Photo unavailable</small>
  ) : (
    <Image
      unoptimized
      fill
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setBroken(true)}
    />
  );
}
export function ProductGallery({ product }: { product: Product }) {
  const images = photos(product);
  const [selected, select] = useState(0);
  const index = selected < images.length ? selected : 0;
  return (
    <div
      className="listing-gallery"
      role="group"
      aria-label={product.name + " photos"}
    >
      <div className="product-image">
        {images.length ? (
          <Photo
            key={images[index]}
            src={images[index]}
            alt={product.name + " · " + (index + 1) + " of " + images.length}
          />
        ) : (
          <Icon name={product.kind === "Single" ? "Specialist" : "storage"} />
        )}
        <span>
          {product.origin === "China" ? "China" : "UK"} ·{" "}
          {product.kind === "Pallet"
            ? product.pack + " units / pallet"
            : "Single item"}
        </span>
        {images.length > 1 && (
          <div className="photo-switch">
            <button
              type="button"
              aria-label="Previous photo"
              onClick={() =>
                select((index + images.length - 1) % images.length)
              }
            >
              <Icon name="left" />
            </button>
            <b aria-live="polite">
              {index + 1} / {images.length}
            </b>
            <button
              type="button"
              aria-label="Next photo"
              onClick={() => select((index + 1) % images.length)}
            >
              <Icon name="arrow" />
            </button>
          </div>
        )}
      </div>
      {images.length > 1 && (
        <div className="photo-strip">
          {images.map((src, i) => (
            <button
              key={src}
              type="button"
              aria-label={"Show photo " + (i + 1)}
              aria-pressed={index === i}
              onClick={() => select(i)}
            >
              <Photo src={src} alt="" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function GalleryEditor({
  product,
  onBusy,
}: {
  product?: Product;
  onBusy: (v: boolean) => void;
}) {
  const [images, set] = useState(() => photos(product));
  const [url, update] = useState("");
  const [error, warn] = useState("");
  const [busy, start] = useState(false);
  function addLink() {
    const link = url.trim();
    if (
      !URL.canParse(link) ||
      !link.startsWith("https://") ||
      images.includes(link)
    ) {
      warn("Enter a unique HTTPS photo URL.");
      return;
    }
    set([...images, link]);
    update("");
    warn("");
  }
  async function upload(files: File[]) {
    if (files.length + images.length > 10) {
      warn("Choose up to ten photos in total.");
      return;
    }
    start(true);
    onBusy(true);
    warn("");
    try {
      for (const file of files) {
        if (file.size > 8388608)
          throw Error("Each photo must be 8 MB or smaller.");
        const res = await fetch("/api/product-photos", {
          method: "POST",
          headers: { "X-Gallery-Upload": "1" },
          body: file,
        });
        if (!res.ok)
          throw Error(
            "Upload failed. Choose a JPEG, PNG or WebP up to 8 MB and 40 megapixels.",
          );
        const { path } = await res.json();
        set((list) => [...list, path]);
      }
    } catch (e) {
      warn(e instanceof Error ? e.message : "Could not upload photos.");
    } finally {
      start(false);
      onBusy(false);
    }
  }
  return (
    <fieldset className="gallery-editor" disabled={busy}>
      <legend>Product gallery · {images.length}/10</legend>
      <small>
        First image is the cover. Upload JPEG, PNG or WebP up to 8 MB each.
      </small>
      {images.map((src, i) => (
        <div className="photo-edit" key={src}>
          <input type="hidden" name="gallery" value={src} />
          <div className="photo-thumb">
            <Photo src={src} alt={"Photo " + (i + 1)} />
          </div>
          {i === 0 ? (
            <strong>Cover</strong>
          ) : (
            <button
              type="button"
              className="light"
              onClick={() => set([src, ...images.filter((v) => v !== src)])}
            >
              Make cover
            </button>
          )}
          <button
            type="button"
            className="light"
            onClick={() => set(images.filter((v) => v !== src))}
          >
            Remove
          </button>
        </div>
      ))}
      {images.length < 10 && (
        <>
          <label>
            Upload photos
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const files = Array.from(e.target.files ?? []);
                e.target.value = "";
                void upload(files);
              }}
            />
          </label>
          <label>
            Or add an HTTPS photo URL
            <input
              type="url"
              maxLength={1200}
              value={url}
              placeholder="https://…"
              onChange={(e) => update(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addLink();
                }
              }}
            />
          </label>
          <button type="button" className="light" onClick={addLink}>
            + Add URL
          </button>
        </>
      )}
      {busy && <p role="status">Uploading photos…</p>}
      {error && <p role="alert">{error}</p>}
    </fieldset>
  );
}
