import { test, expect } from "@playwright/test";

for (const area of ["portal", "staff"]) {
  test(`${area} password visibility preserves input without submitting`, async ({
    page,
  }) => {
    await page.goto("/login?area=" + area);
    const password = page
      .getByLabel("Password", { exact: true })
      .filter({ visible: true });
    await expect(password).toHaveAttribute("type", "password");
    await password.fill("example input");
    await page.getByRole("button", { name: "Show password" }).click();
    await expect(password).toHaveAttribute("type", "text");
    await page.getByRole("button", { name: "Hide password" }).press("Enter");
    await expect(password).toHaveAttribute("type", "password");
    await expect(password).toHaveValue("example input");
  });
}

test("customer policies are readable and link to privacy controls", async ({
  page,
}) => {
  for (const policy of ["privacy", "terms", "returns"]) {
    await page.goto("/policies/" + policy);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(
      page.getByRole("link", { name: "My data and account" }),
    ).toHaveAttribute("href", "/account#privacy");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
  }
});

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
