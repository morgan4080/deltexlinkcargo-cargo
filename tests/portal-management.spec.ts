import { test, expect, type Page } from "@playwright/test";
import { parseEnv } from "node:util";
import { readFileSync } from "node:fs";

test.skip(
  process.env.TEST_PORTALS !== "1",
  "Requires local staff and customer accounts and a populated catalogue.",
);
test.use({ trace: "off" });
async function login(page: Page, role: "STAFF" | "CUSTOMER") {
  const env = parseEnv(readFileSync(".env.portal-development", "utf8"));
  await page.goto(role === "STAFF" ? "/login?area=staff" : "/login");
  await page
    .locator("input[name=identifier]:visible")
    .fill(env[role + "_EMAIL"]!);
  await page
    .locator("input[name=password]:visible")
    .fill(env[role + "_PASSWORD"]!);
  await page.getByRole("button", { name: /Sign in/ }).click();
  await page.waitForURL("**/" + (role === "STAFF" ? "staff" : "portal"));
  await page.getByRole("button", { name: "Open navigation" }).click();
  return page.locator("#workspace-menu:visible");
}
test("Administrator browses, filters and opens pricing without altering inventory", async ({
  page,
}) => {
  const menu = await login(page, "STAFF");
  await expect(menu.getByText("Payment settings")).toBeVisible();
  await menu.getByText("Product listings").click();
  const rows = page.locator(".product-row:visible");
  await expect(rows).toHaveCount(15);
  await page.getByRole("link", { name: "Page 2", exact: true }).click();
  await expect(page.locator(".activity-heading")).toContainText("16–");
  const toggle = page.getByLabel("More filters");
  if (await toggle.isVisible()) await toggle.check();
  const filters = page.locator(".catalogue-filters");
  await filters.getByLabel("Category").selectOption({ label: "Home" });
  await filters.getByLabel("Min KES").fill("1");
  await filters.getByLabel("Max KES").fill("99999");
  await filters.getByRole("button").click();
  await expect(page).toHaveURL(/category=Home/);
  await expect(rows.first()).toContainText("Home");
  await rows.first().getByRole("button").click();
  await page.locator("select[name=sale]").selectOption("wholesale");
  await expect(page.locator("input[name=moq]")).toBeVisible();
  await expect(page.locator("input[name=wholesale0air]")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
  await page
    .getByRole("navigation", { name: "Management" })
    .getByText("Payment settings")
    .click();
  await expect(page.locator(".payment-settings")).toBeVisible();
  await expect(rows).toHaveCount(0);
});
test("Customer navigates personal views and cannot access management", async ({
  page,
}) => {
  const menu = await login(page, "CUSTOMER");
  await expect(menu.getByText("Product listings")).toHaveCount(0);
  for (const name of [
    "Warehouses",
    "Notifications",
    "Payments",
    "Quotations",
    "Orders",
  ]) {
    await menu.getByText(name, { exact: true }).click();
    await expect(
      page.getByRole("heading", { name, exact: true, level: 1 }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Open navigation" }).click();
  }
  await page.goto("/manage/products");
  await expect(page).toHaveURL(/\/portal$/);
});

test("Warehouse editing is scoped to a location and cancels cleanly", async ({
  page,
}) => {
  const menu = await login(page, "STAFF");
  await menu.getByText("Warehouses", { exact: true }).click();
  await page
    .getByRole("button", { name: "United Kingdom", exact: true })
    .click();
  const card = page.locator(".hub:visible").filter({ hasText: "Hayes" });
  const original = await card.locator("address").innerText();
  await card.getByRole("button", { name: "Edit address" }).click();
  const input = card.getByRole("textbox", { name: /Public address/ });
  await expect(input).toHaveValue(original);
  await input.fill("Unsaved street");
  await expect(card.locator("output")).toBeHidden();
  await card.getByRole("button", { name: "Cancel" }).click();
  await expect(card.locator("address")).toHaveText(original);
  await expect(page.locator(".freight-desk output:empty:visible")).toHaveCount(
    0,
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
});
test("Order summary separates long names from the status and toggles", async ({
  page,
}) => {
  const menu = await login(page, "CUSTOMER");
  await menu.getByText("Orders", { exact: true }).click();
  await page.getByRole("searchbox").waitFor();
  const card = page.locator(".order-card:visible").first();
  test.skip(!(await card.count()), "Requires a development order");
  const head = card.locator("summary").first();
  await head.evaluate((el) =>
    el
      .querySelector(".order-heading")!
      .append(" Applied Nutrition Critical Whey Protein Powder"),
  );
  await head.click();
  await expect(card).toHaveAttribute("open", "");
  expect(
    await head.evaluate((el) => {
      const a = el.querySelector(".order-heading")!.getBoundingClientRect(),
        b = el.querySelector(".order-state")!.getBoundingClientRect();
      return (
        (a.right <= b.left || a.bottom <= b.top) &&
        document.documentElement.scrollWidth <= innerWidth
      );
    }),
  ).toBeTruthy();
  await head.click();
  await expect(card).not.toHaveAttribute("open", "");
});

test("Warehouse addresses and receiving notes follow the selected mode", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text: string) =>
          sessionStorage.setItem("clipboard-test", text),
      },
    });
  });
  await page.goto("/orders?view=warehouses");
  await expect(page).toHaveURL(/login\?next=/);
  const menu = await login(page, "CUSTOMER");
  await menu.getByText("Warehouses", { exact: true }).click();
  const area = page.locator(".receiving:visible");
  await expect(area).toContainText("Guangzhou Air");
  await expect(area).not.toContainText("Guangzhou Sea");
  await expect(area).not.toContainText("Kenya delivery");
  const air = area.locator("article").filter({ hasText: "Guangzhou Air" });
  const copied = () =>
    page.evaluate(() => sessionStorage.getItem("clipboard-test"));
  await air.getByRole("button", { name: "Copy address" }).click();
  await expect.poll(copied).toEqual(await air.locator("address").innerText());
  await air.getByRole("button", { name: "Copy instructions" }).click();
  await expect
    .poll(copied)
    .toEqual(await air.locator(".receiving-block p").innerText());
  await area.getByRole("button", { name: "Sea freight" }).click();
  await expect(area).not.toContainText("Guangzhou Air");
  await expect(area).toContainText("Hayes");
  await expect(area).toContainText("Yiwu");
  const uk = area.locator("article").filter({ hasText: "Hayes" });
  await uk.getByRole("button", { name: "Copy all details" }).click();
  await expect.poll(copied).toContain("Sea freight");
  const sea = area.locator("article").filter({ hasText: "Guangzhou Sea" });
  await sea.getByRole("button", { name: "Copy all details" }).click();
  await expect.poll(copied).toContain(await sea.locator("address").innerText());
  expect(await copied()).toContain(
    await sea.locator(".receiving-block p").innerText(),
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
});
