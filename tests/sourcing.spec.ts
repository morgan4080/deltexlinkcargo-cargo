import { test, expect } from "@playwright/test";
test("retired freight links point to sourcing", async ({ page }) => {
  for (const path of ["/services/air-freight", "/services/sea-freight"]) {
    await page.goto(path);
    await expect(page).toHaveURL("/sourcing");
    await expect(page.locator("form.quote")).toHaveCount(0);
  }
});
for (const [country, origin] of [
  ["uk", "United Kingdom"],
  ["china", "China"],
]) {
  test("shop by link from " + country, async ({ page }) => {
    await page.goto("/shopping");
    const form = page.locator("#" + country + " .start-list");
    const url = "https://shop.example/linen-jacket.html";
    await form.getByLabel("Product link").fill(url);
    await form.getByRole("button").click();
    await expect(page.locator('#route [name="origin"]')).toHaveValue(origin);
    await expect(page.locator('#route [name="url"]')).toHaveValue(url);
    await expect(page.locator('#route [name="name"]')).toHaveValue(
      "linen jacket",
    );
    await expect(page.url()).not.toContain("linen-jacket");
    await page.locator("#route").getByText("Save draft & sign in").click();
    await expect(page).toHaveURL("/login?next=sourcing");
    await page.goto("/sourcing");
    await expect(page.locator('#route [name="origin"]')).toHaveValue(origin);
    await expect(page.locator('#route [name="url"]')).toHaveValue(url);
  });
}
test("bulk list and protected management", async ({ page }) => {
  await page.goto("/sourcing");
  await page.locator("#route").getByText("Add multiple links").click();
  await page
    .locator("#route")
    .getByLabel("Product links", { exact: true })
    .fill("https://shop.example/oak-desk\nhttps://shop.example/pink-mug");
  await page.locator("#route").getByText("Add links to list").click();
  await expect(page.locator("[name=name]:visible").last()).toHaveValue(
    "pink mug",
  );
  await page.getByRole("button", { name: "Remove" }).first().click();
  await expect(page.locator("[name=name]:visible")).toHaveCount(1);
  await page.goto("/manage");
  await expect(page).toHaveURL("/login?area=staff");
});
