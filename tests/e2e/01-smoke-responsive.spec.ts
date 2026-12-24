import { expect, test } from "@playwright/test";

test.describe("Staging Safety & Public Auth Smoke", () => {
  test("login screen renders cleanly with no horizontal overflow or console errors", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/");
    await expect(page.getByRole("heading", { name: /sign in/i })).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(overflow, "Page must not scroll horizontally").toBe(false);
    expect(consoleErrors, "No console errors on login").toEqual([]);
  });

  test("register screen renders cleanly and validates empty submit", async ({ page }) => {
    await page.goto("/register");
    await expect(page.getByRole("heading", { name: /create your account/i })).toBeVisible();

    const submit = page.getByRole("button", { name: /create account/i });
    await submit.click();
    await expect(page.getByText(/required|valid|enter/i).first()).toBeVisible();
  });

  test("unauthenticated access to /home and /admin redirects away", async ({ page }) => {
    await page.goto("/home");
    await expect(page).not.toHaveURL(/\/home$/);

    await page.goto("/admin");
    await expect(page).not.toHaveURL(/\/admin$/);
  });
});
