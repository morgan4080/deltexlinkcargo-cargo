import { test, expect } from "@playwright/test";

test.skip(
  process.env.TEST_UK_CATALOGUE !== "1",
  "Requires the local UK catalogue import",
);

test("Aptamil Advanced shows the selected tin and six-pack price", async ({
  page,
}) => {
  await page.goto("/marketplace?listing=579d7f89-dcae-50f3-8dfe-2802743a01ba");
  const gallery = page.locator(".listing-gallery:visible");
  for (const stage of [1, 2, 3]) {
    await page
      .getByRole("button", { name: "Stage " + stage, exact: true })
      .click();
    await expect(page.locator(".product-price:visible")).toContainText(
      "4,577.76",
    );
    await expect(page.locator(".product-spec:visible")).toContainText(
      "27,466.56",
    );
    for (const side of ["front", "left", "right", "back"]) {
      if (side !== "front") await gallery.getByLabel("Next photo").click();
      const image = gallery.locator(".product-image img");
      await expect(image).toHaveJSProperty(
        "src",
        new URL("/aptamil/advanced-" + stage + "-" + side + ".webp", page.url())
          .href,
      );
      await image.scrollIntoViewIfNeeded();
      await expect
        .poll(() =>
          image.evaluate((el) => (el as HTMLImageElement).naturalWidth),
        )
        .toBeGreaterThan(0);
    }
  }
});

test("marketplace picks loop within the selected category", async ({
  page,
}) => {
  await page.goto("/");
  const picks = page.getByRole("region", { name: "Marketplace picks" });
  await picks.getByRole("button", { name: "Pets", exact: true }).click();
  const first = picks.locator(".picks a:not([inert])").first();
  await expect(first.locator("small")).toHaveText("Pets");
  const initial = await first.getAttribute("href");
  await picks.getByLabel("Previous products").click();
  await expect(first).not.toHaveAttribute("href", initial!);
  await picks.getByLabel("Next products").click();
  await expect(first).toHaveAttribute("href", initial!);
  await picks.scrollIntoViewIfNeeded();
  await picks.getByLabel("Play products").click();
  await expect(first).not.toHaveAttribute("href", initial!, { timeout: 7000 });
  await picks.getByLabel("Pause products").click();
  await first.click();
  await expect(page).toHaveURL(/marketplace\?listing=/);
});

test("category, manufacturer and search narrow the same results", async ({
  page,
}, info) => {
  await page.goto("/marketplace");
  if (info.project.name === "mobile")
    await page.getByRole("button", { name: /^Filters/ }).click();
  const filters = page.locator(".shop-filters");
  const count = page.locator(".shop-tools strong:visible");
  await expect(count).toHaveCount(1);
  const initial = await count.innerText();
  await filters
    .getByRole("checkbox", { name: /Protein\s*\d/i })
    .first()
    .check();
  await filters.getByRole("checkbox", { name: /Myprotein/i }).check();
  await expect(count).not.toHaveText(initial);
  await expect(page.locator(".shop-grid article").first()).toContainText(
    "Myprotein",
  );
  await expect(page.locator(".shop-grid article").first()).toContainText(
    "Protein",
  );
  await page.getByRole("searchbox").fill("Impact Whey Isolate");
  await expect(count).toHaveText("1 product");
  await filters.getByRole("button", { name: "Clear all" }).click();
  await expect(count).toHaveText(initial);
  await page.getByRole("searchbox").fill("Cordless drill");
  await expect(count).toHaveText("0 products");
});

test("the complete furniture lot links to stock-specific, unpriced designs", async ({
  page,
}) => {
  test.skip(process.env.TEST_HALIFAX !== "1", "Requires Halifax stock");
  await page.goto("/marketplace?category=Furniture");
  if ((page.viewportSize()?.width ?? 0) < 800)
    await page.getByRole("button", { name: /^Filters/ }).click();
  await page.getByRole("checkbox", { name: /Unspecified/ }).check();
  await expect(page.locator(".furniture-card")).toHaveCount(22);
  await expect(
    page.locator(".furniture-card").getByText("Price on request"),
  ).toHaveCount(22);
  const photos = page.locator(".furniture-card .furniture-cover");
  await expect(photos).toHaveCount(22);
  await expect(photos.first().locator("img")).toHaveCount(3);
  const visiblePhotos = await photos.evaluateAll(async (covers) =>
    Promise.all(
      covers.map(async (cover) => {
        const images = Array.from(cover.querySelectorAll("img"));
        return (
          images.length > 0 &&
          (
            await Promise.all(
              images.map(async (img) => {
                img.loading = "eager";
                await img.decode();
                return (
                  img.naturalWidth > 0 &&
                  img.offsetWidth > 0 &&
                  img.offsetHeight > 0
                );
              }),
            )
          ).every(Boolean)
        );
      }),
    ),
  );
  expect(visiblePhotos.every(Boolean)).toBe(true);
  await page.getByRole("link", { name: /Explore the parcel/ }).click();
  await expect(page.locator(".parcel-list a")).toHaveCount(57);
  await page.getByLabel("Find a piece").fill("B129CT");
  await page.locator(".parcel-list a").click();
  await expect(page.locator(".furniture-photo img")).toHaveAttribute(
    "src",
    /B129CT/,
  );
  await expect(page.locator(".furniture-caption")).toContainText(
    "black-painted",
  );
  await page.locator(".designs button").last().click();
  await expect(page.locator(".furniture-photo img")).toHaveAttribute(
    "src",
    /B181/,
  );
  await expect(page.locator(".product-price")).toHaveText("Price on request");
  await expect(page.locator(".furniture a.primary")).toHaveAttribute(
    "href",
    /B181/,
  );
});

test("bathroom panels share a parcel and expose material variants", async ({
  page,
}) => {
  test.skip(process.env.TEST_BOARDS !== "1", "Requires the board catalogue");
  await page.goto("/marketplace?category=Bathroom%20wall%20panels");
  await page.getByRole("button", { name: "See more products" }).click();
  await expect(page.locator(".board-card")).toHaveCount(43);
  expect(
    await page.locator(".board-card").evaluateAll((cards) =>
      Promise.all(
        cards.map(async (card) => {
          const img = card.querySelector("img");
          if (!img) return false;
          img.loading = "eager";
          await img.decode();
          return img.naturalWidth > 0;
        }),
      ),
    ),
  ).not.toContain(false);
  await page.getByRole("link", { name: /Explore the parcel/ }).click();
  await expect(page.locator(".parcel-list a")).toHaveCount(61);
  await page.getByLabel("Find a piece").fill("20003024");
  await page.locator(".parcel-list a").click();
  await expect(page.locator(".board-spec")).toContainText("MDF");
  await expect(page.locator(".furniture-caption")).toContainText(
    "AI-generated",
  );
  await page.locator(".designs button").first().click();
  await expect(page.locator(".board-spec")).toContainText("PLY");
  await expect(page.locator(".product-price")).toHaveText("Price on request");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("tap parcel opens the selected finish and preserves pair quantities", async ({
  page,
}) => {
  test.skip(process.env.TEST_TAPS !== "1", "Requires tap stock");
  await page.goto("/marketplace?category=Kitchen%20taps");
  await expect(page.locator(".tap-card")).toHaveCount(17);
  await page.getByRole("link", { name: /Explore the parcel/ }).click();
  await expect(page.locator(".parcel-list a")).toHaveCount(19);
  await expect(page.locator(".parcel-list img")).toHaveCount(19);
  await page.locator(".parcel-list img").evaluateAll((images) =>
    Promise.all(
      images.map((el) => {
        const img = el as HTMLImageElement;
        img.loading = "eager";
        return img.decode();
      }),
    ),
  );
  const url = page.url();
  await page.getByLabel("Find a piece").fill("TMX1BF");
  await page.locator(".parcel-list a").click();
  await expect(page.locator(".furniture-photo img")).toHaveAttribute(
    "src",
    /TMX1BF/,
  );
  await page.locator(".designs button").first().click();
  await expect(page.locator(".furniture-photo img")).toHaveAttribute(
    "src",
    /TMX1CM/,
  );
  await expect(page.locator(".product-price")).toHaveText("Price on request");
  await page.goto(url);
  await expect(page.locator(".parcel-list a")).toHaveCount(19);
  await page.getByLabel("Find a piece").fill("TAP9013");
  await page.locator(".parcel-list a").click();
  await expect(page.getByLabel(/Quantity in pairs/)).toHaveAttribute(
    "max",
    "4",
  );
  await expect(page.locator(".furniture a.primary")).toHaveAttribute(
    "href",
    /TAP9013/,
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("SIP parcel links to quantity requests and all three supplier photos", async ({
  page,
}) => {
  test.skip(process.env.TEST_SIP !== "1", "Requires SIP stock");
  await page.goto("/marketplace?category=Power%20tools");
  await expect(page.locator(".tool-card")).toHaveCount(2);
  await page.getByRole("link", { name: /Explore the parcel/ }).click();
  await expect(page.locator(".product-info h1")).toContainText("Parcel of 150");
  await page.getByRole("link", { name: /Request individual units/ }).click();
  await expect(page.getByLabel(/Quantity ·/)).toHaveAttribute("max", "150");
  await expect(page.locator(".product-spec")).toContainText("5,300 rpm");
  for (const view of ["saw", "table", "bag"]) {
    const photo = page.locator(".product-media .product-image img");
    await expect(photo).toHaveAttribute("src", new RegExp("01513-" + view));
    await photo.evaluate((img) => (img as HTMLImageElement).decode());
    await page.getByRole("button", { name: "Next photo" }).click();
  }
  await page.getByLabel(/Quantity ·/).fill("3");
  await expect(page.locator(".furniture a.primary")).toHaveAttribute(
    "href",
    /01513/,
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("Dunelm parcel links to colour-specific quantities", async ({
  page,
}, info) => {
  test.skip(process.env.TEST_DUNELM !== "1", "Requires Dunelm overstock");
  await page.goto("/marketplace?category=Furniture");
  if (info.project.name === "mobile")
    await page.getByRole("button", { name: /^Filters/ }).click();
  await page.getByRole("checkbox", { name: /Dunelm/ }).check();
  await expect(page.locator(".furniture-card")).toHaveCount(10);
  await page.getByRole("link", { name: /Explore the parcel/ }).click();
  await expect(page.locator(".parcel-list a")).toHaveCount(13);
  await expect(page.locator(".product-info .tag")).toContainText("593 pieces");
  await page.locator(".parcel-list img").evaluateAll((images) =>
    Promise.all(
      images.map((el) => {
        const img = el as HTMLImageElement;
        img.loading = "eager";
        return img.decode();
      }),
    ),
  );
  const url = page.url();
  await page.getByLabel("Find a piece").fill("Pink");
  await page.locator(".parcel-list a").click();
  await expect(page.locator(".furniture-caption")).toContainText("Olive shown");
  await expect(page.getByLabel(/Quantity ·/)).toHaveAttribute("max", "4");
  await expect(page.locator(".furniture a.primary")).toHaveAttribute(
    "href",
    /DLC-BOX-PINK/,
  );
  await page.goto(url);
  await expect(page.locator(".parcel-list a")).toHaveCount(13);
  await page.getByLabel("Find a piece").fill("30930320");
  await page.locator(".parcel-list a").click();
  await expect(page.getByLabel(/Quantity ·/)).toHaveAttribute("max", "138");
  await page.getByRole("button", { name: /Terracotta/ }).click();
  await expect(page.getByLabel(/Quantity ·/)).toHaveAttribute("max", "146");
  await expect(page.locator(".furniture-photo img")).toHaveAttribute(
    "src",
    /30893334/,
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("Aptamil stages use the corresponding UK pack and air-only prices", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".pack-scene:visible img")).toHaveCount(2);
  for (const [index, range] of ["4", "5"].entries()) {
    await page.goto("/marketplace?category=Baby%20formula");
    const cards = page.locator("article.catalogue:visible");
    await expect(cards).toHaveCount(2);
    await cards
      .filter({ hasText: index ? /Aptamil Advanced/ : /Aptamil ·/ })
      .getByRole("link")
      .first()
      .click();
    const picker = page.getByRole("group", { name: "Pack stages" });
    for (const stage of [1, 2, 3]) {
      await picker.getByRole("button", { name: "Stage " + stage }).click();
      await expect(
        page.locator(".product-media:visible img").first(),
      ).toHaveJSProperty(
        "src",
        new URL("/aptamil/5-" + range + "-" + stage + ".webp", page.url()).href,
      );
    }
    await expect(page.locator(".delivery-options:visible")).not.toContainText(
      "Sea",
    );
    await expect(page.locator(".mix-options:visible input")).toHaveValue(
      index ? "1" : "360",
    );
  }
});

test("Wholesale slide opens a shareable selection of pallets and wholesale stock", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Next slide" }).click();
  await page.getByRole("link", { name: "Browse bulk products" }).click();
  await expect(page).toHaveURL(/marketplace\?type=bulk$/);
  const bulk = page.getByRole("button", { name: "Bulk & wholesale" });
  await expect(bulk).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(bulk).toHaveAttribute("aria-pressed", "true");
  const count = async () =>
    parseInt(await page.locator(".shop-tools:visible strong").innerText());
  const combined = await count();
  const lots = page.getByRole("button", { name: "Bulk lots", exact: true });
  await lots.click();
  await expect(lots).toHaveAttribute("aria-pressed", "true");
  expect(await count()).toBeLessThan(combined);
  const wholesale = page.getByRole("button", {
    name: "Wholesale",
    exact: true,
  });
  await wholesale.click();
  await expect(wholesale).toHaveAttribute("aria-pressed", "true");
  expect(await count()).toBeLessThan(combined);
  await page.getByRole("button", { name: "Clear all", exact: true }).click();
  await expect(page).toHaveURL(/\/marketplace$/);
  expect(await count()).toBeGreaterThan(combined);
});

test("Kendamil stages are sold by the box with matching photos", async ({
  page,
}) => {
  for (const [id, code, price] of [
    ["42c68159-264e-5e38-82ee-e8de0643eb26", "5-6", "21,318.96"],
    ["802c7d6d-86e8-50fa-8a45-ac3e6dadf717", "5-7", "23,455.20"],
  ]) {
    await page.goto("/marketplace?listing=" + id);
    for (const stage of [1, 2, 3]) {
      await page
        .getByRole("button", { name: "Stage " + stage, exact: true })
        .click();
      const img = page.locator(".product-media:visible .product-image img");
      await expect(img).toHaveJSProperty(
        "src",
        new URL("/kendamil/" + code + "-" + stage + ".webp", page.url()).href,
      );
      await img.scrollIntoViewIfNeeded();
      await expect
        .poll(() => img.evaluate((el) => (el as HTMLImageElement).naturalWidth))
        .toBeGreaterThan(0);
      await expect(page.locator(".totals:visible")).toContainText("1 box");
      await expect(page.locator(".totals:visible")).toContainText(price);
    }
  }
});
