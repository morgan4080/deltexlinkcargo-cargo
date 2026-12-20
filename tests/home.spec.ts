import { test, expect, type Page } from "@playwright/test";

async function contactInfo(page: Page) {
  await page.getByLabel("Company").fill("Test company");
  await page.getByLabel("Full name").fill("Test Person");
  await page.getByLabel("Work email").fill("test@example.com");
}
test("homepage responds without horizontal scrolling", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  }
  await page.getByRole("button", { name: "Next photograph" }).click();
  await expect(page.locator(".gallery")).toContainText("Air freight");
  await page.getByRole("tab", { name: "UK to Kenya" }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("tabpanel")).toContainText("China");
  expect(errors).toEqual([]);
});

test("plan, correct, review and download a shipment", async ({ page }) => {
  await page.goto("/");
  const dialog = page.getByRole("dialog");
  await page.getByLabel("Air", { exact: true }).check();
  await page.getByRole("button", { name: "All routes" }).click();
  await dialog.getByText("China", { exact: true }).click();
  await dialog.getByText("Use this route").click();
  const form = page.locator("#route");
  await expect(form.locator("[name=origin]")).toHaveValue("China");
  await form.locator("[name=origin]").selectOption("United Kingdom");
  await expect(form.locator("[name=destination]")).toHaveValue("Kenya");
  await form.locator(".primary").click();
  await page.getByLabel("Cargo description").fill("Spare parts");
  await page.getByLabel("Total gross weight").fill("150");
  await page.locator("#add").click();
  for (const input of await page.locator(".line input").all())
    await input.fill("3");
  await dialog.getByText("Edit route").click();
  await form.locator(".primary").click();
  await expect(page.locator(".line")).toHaveCount(2);
  await expect(page.getByLabel("Cargo description")).toHaveValue("Spare parts");
  await dialog.getByText("Remove").click();
  await contactInfo(page);
  await dialog.getByText("Review quote request").click();
  await expect(dialog.locator("pre")).toContainText("United Kingdom → Kenya");
  await dialog.getByText("Edit details").click();
  await expect(page.getByLabel("Total gross weight")).toHaveValue("150");
  await dialog.getByText("Review quote request").click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    dialog.getByText("Download quote request").click(),
  ]);
  expect(download.suggestedFilename()).toBe("deltex-quote.txt");
});

test("contact can be opened, reviewed and dismissed", async ({
  page,
}, info) => {
  await page.goto("/");
  if (info.project.name === "mobile") await page.locator("#menu").click();
  await page.getByRole("button", { name: "Contact", exact: true }).click();
  await page.locator("dialog summary").click();
  for (const area of ["dialog", "footer"]) {
    const offices = page.locator(area + " .offices");
    await expect(offices.locator("address")).toHaveCount(4);
    await expect(offices.getByText("China – Guangzhou")).toBeVisible();
    await expect(offices.locator('a[href="tel:+254714076995"]')).toBeVisible();
  }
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

test("only Kenya lanes, sourcing drafts and protected settings", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".modes input")).toHaveCount(2);
  await expect(page.locator(".lane-select option")).toHaveText([
    "Choose origin",
    "United Kingdom",
    "China",
  ]);
  await expect(
    page.locator(".lane-select [name=destination]"),
  ).not.toBeEditable();
  await page.locator('#service-list a[href="/sourcing"]').click();
  await page
    .getByLabel("Product links", { exact: true })
    .fill("https://shop.example/oak-desk\nhttps://shop.example/pink-mug");
  await page.getByText("Add links to list").click();
  await expect(page.locator("[name=name]:visible").last()).toHaveValue(
    "pink mug",
  );
  await page.getByRole("button", { name: "Remove" }).first().click();
  await expect(page.locator("[name=name]:visible")).toHaveCount(1);
  await page.getByText("Save draft & sign in").click();
  await expect(page).toHaveURL("/login?next=sourcing");
  await page.goto("/manage");
  await expect(page).toHaveURL("/login?area=staff");
});

test("page links return to the hero and section links keep their target", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const expectHero = async (path: string) => {
    await expect(page).toHaveURL(path);
    await expect(page.locator("main:visible h1:visible")).toBeInViewport();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  };
  const sea = "/services/sea-freight";
  await page.locator('footer:visible a[href="/services/sea-freight"]').click();
  await expectHero(sea);
  await page.locator("footer:visible .brand").click();
  await expectHero("/");
  await page.locator('footer:visible a[href="/#about"]').click();
  await expect(page).toHaveURL("/#about");
  await expect(page.locator("#about:visible")).toBeInViewport();
  await page.locator("header:visible .brand").click();
  await expectHero("/");
});

test("hero loops without resetting the shipment", async ({ page }) => {
  await page.goto("/");
  const gallery = page.locator(".gallery");
  const play = gallery.getByRole("button", { name: "Play slides" });
  await expect(play).toBeVisible();
  await page.getByLabel("Air", { exact: true }).check();
  await page.locator("#route [name=origin]").selectOption("China");
  await play.click();
  for (const label of ["Air freight", "Sourcing", "Sea freight"]) {
    await gallery.locator("i").evaluate((el) => el.getAnimations()[0].finish());
    await expect(gallery).toContainText(label);
  }
  await gallery.getByRole("button", { name: "Pause slides" }).click();
  await expect(gallery.locator("i")).toHaveCSS(
    "animation-play-state",
    "paused",
  );
  await gallery.getByRole("button", { name: "Previous photograph" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Send a link.",
  );
  await expect(page.getByLabel("Air", { exact: true })).toBeChecked();
  await expect(page.locator("#route [name=origin]")).toHaveValue("China");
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

test("KES is the default and the display selector only changes estimates", async ({
  page,
}) => {
  await page.route("**/api/rates", (route) =>
    route.fulfill({
      json: {
        fx: [{ currency: "GBP", rate: 169.64, effective: "2026-12-01" }],
        lanes: [
          {
            market: "United Kingdom",
            mode: "Air",
            unit: 8,
            basis: "kg",
            currency: "GBP",
          },
        ],
      },
    }),
  );
  await page.goto("/");
  const currency = page.getByLabel("Display currency");
  await expect(currency).toHaveValue("KES");
  await page.locator("#route [name=origin]").selectOption("United Kingdom");
  await expect(page.locator(".lane-price")).toContainText("KES 1,357.12");
  await currency.selectOption("GBP");
  await expect(page.locator(".lane-price")).toContainText("GBP 8.00");
  await currency.selectOption("KES");
  await expect(page.locator(".lane-price")).toContainText("KES 1,357.12");
});
