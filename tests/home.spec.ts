import { test, expect, type Page } from "@playwright/test";

async function contactInfo(page: Page) {
  await page.getByLabel("Company").fill("Test company");
  await page.getByLabel("Full name").fill("Test Person");
  await page.getByLabel("Work email").fill("test@example.com");
}
test("contact can be opened, reviewed and dismissed", async ({
  page,
}, info) => {
  const locations = [
    {
      market: "United Kingdom",
      name: "Hayes",
      address: "Test depot\n+44 7756 142485",
    },
    {
      market: "Kenya",
      name: "Nairobi",
      address: "Test office\n+254 714 076 995",
    },
  ];
  await page.route("**/api/locations", (route) =>
    route.fulfill({ json: locations }),
  );
  await page.goto("/");
  if (info.project.name === "mobile") await page.locator("#menu").click();
  await page.getByRole("button", { name: "Contact", exact: true }).click();
  await page.locator("dialog summary").click();
  for (const area of ["dialog", "footer"]) {
    const offices = page.locator(area + " .offices");
    await expect(offices.locator("address")).toHaveCount(locations.length);
    await expect(offices).toContainText("Test depot");
    await expect(offices.locator('a[href="tel:+447756142485"]')).toBeVisible();
    await expect(offices.locator('a[href="tel:+254714076995"]')).toBeVisible();
  }
  locations[0].address = "Updated depot";
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  for (const area of ["dialog", "footer"])
    await expect(page.locator(area + " .offices")).toContainText(
      "Updated depot",
    );
  await page.getByLabel("How can we help?").fill("Storage requirements");
  await contactInfo(page);
  await page.getByText("Review inquiry").click();
  await expect(page.locator("dialog pre")).toContainText(
    "Storage requirements",
  );
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog")).not.toBeVisible();
});
test("inquiry endpoint rejects invalid contact and unstructured quote data", async ({
  request,
}) => {
  const invalid = await request.post("/api/inquiry", {
    data: { key: "contact", email: "invalid", body: "Hello" },
  });
  expect(invalid.status()).toBe(400);
  const response = await request.post("/api/inquiry", {
    data: { key: "quote", email: "test@example.com", body: "Hello" },
  });
  expect(response.status()).toBe(400);
});

test("sticky navigation fades with scroll in both directions", async ({
  page,
}) => {
  await page.goto("/");
  const header = page.locator("header:visible");
  for (const [top, alpha] of [
    [0, 0],
    [48, 0.5],
    [140, 1],
    [24, 0.25],
    [0, 0],
  ]) {
    await page.evaluate(
      (y) => window.scrollTo({ top: y, behavior: "instant" }),
      top,
    );
    await expect
      .poll(() =>
        header.evaluate((el) => {
          const style = getComputedStyle(el);
          return [
            el.getBoundingClientRect().top,
            Number(style.getPropertyValue("--bar-opacity")),
          ];
        }),
      )
      .toEqual([0, alpha]);
  }
});

test("shop navigation starts at the hero and respects anchors", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator('footer:visible a[href="/shopping"]').click();
  await expect(page).toHaveURL("/shopping");
  await expect(page.locator("main:visible h1:visible")).toBeInViewport();
  await page.locator("footer:visible .brand").click();
  await expect(page).toHaveURL("/");
  await page.locator('footer:visible a[href="/#about"]').click();
  await expect(page.locator("#about:visible")).toBeInViewport();
  await page.locator("header:visible .brand").click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});
test("three shopping slides loop and preserve the product", async ({
  page,
}) => {
  await page.goto("/");
  const gallery = page.locator(".gallery");
  await expect(gallery.getByLabel("Play slides")).toBeVisible();
  const item = page.getByLabel("Product name or link");
  await item.fill("Running shoes");
  await gallery.getByLabel("Play slides").click();
  for (const label of ["Wholesale", "Marketplace", "Sourcing"]) {
    await gallery.locator("i").evaluate((el) => el.getAnimations()[0].finish());
    await expect(gallery).toContainText(label);
  }
  await gallery.getByLabel("Pause slides").click();
  await expect(item).toHaveValue("Running shoes");
  await page.getByText("Get started").click();
  await expect(page.getByLabel("Product name", { exact: true })).toHaveValue(
    "Running shoes",
  );
});
test("homepage, shopping and sourcing fit narrow screens", async ({ page }) => {
  for (const url of ["/", "/shopping", "/sourcing"]) {
    await page.goto(url);
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
    }
  }
});
test("display currency defaults to KES", async ({ page }) => {
  await page.route("**/api/rates", (route) =>
    route.fulfill({
      json: {
        fx: [{ currency: "GBP", rate: 169.64, effective: "2026-12-01" }],
        lanes: [],
      },
    }),
  );
  await page.goto("/");
  const currency = page.getByLabel("Display currency");
  await expect(currency).toHaveValue("KES");
  await currency.selectOption("GBP");
  await page.reload();
  await expect(currency).toHaveValue("GBP");
});
