"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "./icon";

export function StartList({
  origin,
  onFocus,
}: {
  origin?: string;
  onFocus?: () => void;
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  return (
    <form
      className="start-list"
      onFocus={onFocus}
      onSubmit={(event) => {
        event.preventDefault();
        const value = String(
          new FormData(event.currentTarget).get("item") ?? "",
        ).trim();
        if (!value) return setError("Enter a product name or a link.");
        const isLink = /^https?:\/\//i.test(value);
        if ((isLink && !URL.canParse(value)) || (origin && !isLink))
          return setError("Paste a complete link starting with https://");
        if (!isLink && value.length > 120)
          return setError(
            "Start with a short product name. Add details on the next page.",
          );
        const token = crypto.randomUUID();
        try {
          sessionStorage.setItem(
            "deltex-item-" + token,
            JSON.stringify({ at: Date.now(), value, origin }),
          );
        } catch {
          return setError(
            "Enable session storage or open Sourcing to start a list.",
          );
        }
        router.push("/sourcing?item=" + token + "#list");
      }}
    >
      <div>
        <Icon name="search" />
        <input
          name="item"
          required
          maxLength={1200}
          autoComplete="off"
          aria-label={origin ? "Product link" : "Product name or link"}
          placeholder={
            origin
              ? "Paste the store’s product link"
              : "Describe an item or paste a link"
          }
          onChange={() => setError("")}
        />
        <button type="submit">
          {origin ? "Add to list" : "Get started"} <Icon name="arrow" />
        </button>
      </div>
      {error && <small role="alert">{error}</small>}
    </form>
  );
}
