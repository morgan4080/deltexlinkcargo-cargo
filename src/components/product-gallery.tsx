"use client";
import Image from "next/image";
import { useState } from "react";
import type { Product } from "@/lib/commerce";
import { Icon } from "./icon";

function photos(p?: Product) {
  if (p?.gallery?.length) return p.gallery;
  const cover = p?.image || p?.catalogue?.variants.find((v) => v.image)?.image;
  return cover ? [cover] : [];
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
export function FurnitureCover({
  product,
  code,
}: {
  product: Product;
  code?: string;
}) {
  const options = product.catalogue!.variants;
  const parcel = product.catalogue!.stockType === "parcel";
  const selected = options.find((v) => v.code === code);
  const boards = product.catalogue!.lotId === "shower-boards";
  const taps = product.catalogue!.lotId === "kitchen-taps";
  const dunelm = product.catalogue!.lotId === "dunelm";
  const curated = parcel
    ? options.filter((v) =>
        (dunelm
          ? ["31033216", "30930320", "31007524"]
          : taps
            ? ["TIGNSLAS", "TMX1CM", "TAP3466"]
            : boards
              ? ["812003", "813741", "814021"]
              : ["BCA599", "CA599", "CA631"]
        ).includes(v.code),
      )
    : [];
  const covers = selected
    ? [selected]
    : curated.length
      ? curated
      : options.filter((v) => !v.photoNote).slice(0, boards ? 1 : 3);
  return (
    <div
      className="furniture-cover"
      data-count={covers.length}
      data-wide={covers.every((v) => /^D1/.test(v.code))}
    >
      {covers.map((v) => (
        <div key={v.code}>
          <Photo src={v.image} alt={v.label + " · " + v.code} />
        </div>
      ))}
      {selected?.photoNote ? (
        <small>Olive shown</small>
      ) : boards ? (
        <small>
          {covers.some((v) => v.generated)
            ? "AI illustration"
            : "Reference swatch"}
        </small>
      ) : (
        options.length > 3 &&
        !selected && (
          <small>
            {options.length}{" "}
            {dunelm ? "stock lines" : taps ? "stock codes" : "designs"}
          </small>
        )
      )}
    </div>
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
          {product.catalogue?.stockType
            ? product.catalogue.stockType === "parcel"
              ? "Complete parcel"
              : product.catalogue.section
            : product.catalogue
              ? images[index]?.includes("/art")
                ? "Illustration"
                : "Reference photo"
              : product.kind === "Pallet"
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
