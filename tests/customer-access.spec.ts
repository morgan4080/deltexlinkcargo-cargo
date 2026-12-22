import { test, expect } from "@playwright/test";

test("customer access keeps checkout context and separates staff", async ({
  page,
}) => {
  await page.goto("/login?next=orders");
  await page.getByRole("link", { name: "Create account" }).click();
  await expect(
    page.getByRole("heading", { name: "Create an account" }),
  ).toBeVisible();
  await expect(page.locator("input[name=next]")).toHaveValue("orders");
  await page.getByLabel("Email address").fill("no-mail@example.invalid");
  await page.getByRole("button", { name: /Send verification/ }).click();
  await expect(page.getByRole("status")).toContainText("try again");
  await page.getByText("Back to sign in").click();
  await page.getByText("Forgot password?").click();
  await expect(
    page.getByRole("heading", { name: "Reset your password" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.goto("/login?area=staff&view=signup");
  await expect(page.getByText("Create account")).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Staff sign in" }),
  ).toBeVisible();
});
