import { test, expect } from "@playwright/test";
import { services } from "../src/lib/content";
for (const service of services)
  test(service.slug + " quote", async ({ page }, info) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const url = "/services/" + service.slug;
    await page.goto(url);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      service.name,
    );
    await expect(page).toHaveTitle(service.name + " | Deltex Link Cargo");
    const photo = page.locator(".service-hero img");
    await photo.evaluate(
      async (img) => await (img as HTMLImageElement).decode(),
    );
    const width = page.viewportSize()!.width;
    for (const w of [320, 768, 1024, width]) {
      await page.setViewportSize({ width: w, height: 900 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(w);
    }
    if (process.env.SHOTS)
      await page.screenshot({
        path:
          process.env.SHOTS +
          "/" +
          service.slug +
          "-" +
          info.project.name +
          ".png",
      });
    await page.locator(".service-actions .primary").click();
    const form = page.locator("#route");
    const option = page.locator(".choices button").first();
    await option.click();
    const name = await option.locator("strong").innerText();
    await expect(form.locator("select")).toHaveValue(name);
    if (service.mode) {
      await form.locator("[name=origin]").fill("Dubai");
      await form.locator("[name=destination]").fill("Nairobi");
    } else {
      await expect(form.locator("[name=mode]")).toHaveCount(0);
      for (const input of await form.locator("input").all())
        await input.fill("Sample");
    }
    await form.locator(".primary").click();
    const dialog = page.getByRole("dialog");
    await dialog
      .getByText(service.mode ? "Edit route" : "Edit service details")
      .click();
    await expect(form.locator("select")).toHaveValue(name);
    await form.locator(".primary").click();
    await dialog.getByLabel("Cargo description").fill("Spare parts");
    for (const input of await dialog.locator("[type=number]").all())
      await input.fill("15");
    if (service.mode === "Specialist")
      await dialog.locator("[name=handling]").fill("Handling details");
    await dialog.getByLabel("Company").fill("Test company");
    await dialog.getByLabel("Full name").fill("Test Person");
    await dialog.getByLabel("Work email").fill("test@example.com");
    await dialog.getByText("Review quote request").click();
    await expect(dialog.locator("pre")).toContainText(name);
    await expect(dialog.locator("pre")).toContainText(service.name);
    await dialog.getByText("Edit details").click();
    await expect(dialog.getByLabel("Cargo description")).toHaveValue(
      "Spare parts",
    );
    await dialog.getByText("Review quote request").click();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      dialog.getByText("Download quote request").click(),
    ]);
    expect(download.suggestedFilename()).toBe("deltex-quote.txt");
    await page.keyboard.press("Escape");
    await page.locator("summary").last().click();
    await expect(page.locator("details").last().locator("p")).toBeVisible();
    await page.locator(".related a").first().click();
    await expect(page).not.toHaveURL(url);
    expect(errors).toEqual([]);
  });
test("service links and mobile menu", async ({ page }, info) => {
  await page.goto("/");
  await expect(page.locator("#service-list a")).toHaveCount(6);
  await page.locator("#service-list a").first().click();
  await expect(page).toHaveURL("/services/air-freight");
  if (info.project.name === "desktop")
    await page
      .getByRole("navigation")
      .getByRole("button", { name: "Services" })
      .click();
  else await page.getByRole("button", { name: "Open menu" }).click();
  await page
    .getByRole(info.project.name === "desktop" ? "navigation" : "dialog")
    .getByRole("link", { name: "Sea freight" })
    .click();
  await expect(page).toHaveURL("/services/sea-freight");
  await page.locator("header:visible .brand").click();
  await expect(page).toHaveURL("/");
});
