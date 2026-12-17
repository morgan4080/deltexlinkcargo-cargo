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
  await expect(page.locator(".gallery")).toContainText("Road freight");
  await page.getByRole("tab", { name: "West Africa" }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("tabpanel")).toContainText("Saudi Arabia");
  expect(errors).toEqual([]);
});

test("plan, correct, review and download a shipment", async ({ page }) => {
  await page.goto("/");
  const dialog = page.getByRole("dialog");
  await page.getByLabel("Air", { exact: true }).check();
  await page.getByRole("button", { name: "All destinations" }).click();
  await dialog.getByText("Kenya").click();
  await dialog.getByText("Use this destination").click();
  const form = page.locator("#route");
  await form.locator("[name=origin]").fill("Kenya");
  await form.locator(".primary").click();
  await expect(form.locator("output")).toContainText("different");
  await form.locator("[name=origin]").fill("Dubai");
  await form.locator(".swap").click();
  await expect(form.locator("[name=origin]")).toHaveValue("Kenya");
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
  await expect(dialog.locator("pre")).toContainText("Kenya → Dubai");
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
  await page.getByLabel("How can we help?").fill("Storage requirements");
  await contactInfo(page);
  await page.getByText("Review inquiry").click();
  await expect(page.locator("dialog pre")).toContainText(
    "Storage requirements",
  );
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog")).not.toBeVisible();
});
test("inquiry endpoint validates input and fails closed without credentials", async ({
  request,
}) => {
  const invalid = await request.post("/api/inquiry", {
    data: { key: "contact", email: "invalid", body: "Hello" },
  });
  expect(invalid.status()).toBe(400);
  const response = await request.post("/api/inquiry", {
    data: { key: "quote", email: "test@example.com", body: "Hello" },
  });
  expect(response.status()).toBe(503);
});
