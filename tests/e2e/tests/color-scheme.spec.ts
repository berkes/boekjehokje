import { expect, test } from "@playwright/test";

/**
 * Color mode specs (issue #42): the app follows the OS `prefers-color-scheme`
 * — dark or light — with no in-app toggle. The body background is the
 * palette's `background.default` (CssBaseline), so its computed color tells
 * the mode: light mode rgb(245, 245, 248), dark mode rgb(19, 20, 24).
 */

test.describe("dark mode preferred", () => {
  test.use({ colorScheme: "dark" });

  /**
   * Given my device prefers dark mode
   * When I open the app
   * Then the page renders with the dark palette background
   * So that the app matches my environment without any setting.
   */
  test("the app follows prefers-color-scheme: dark", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Boek je hokje/ }))
      .toBeVisible();
    const background = await page.evaluate(() =>
      getComputedStyle(document.body).backgroundColor
    );
    expect(background).toBe("rgb(19, 20, 24)");
  });
});

test.describe("light mode preferred", () => {
  test.use({ colorScheme: "light" });

  /**
   * Given my device prefers light mode
   * When I open the app
   * Then the page renders with the light palette background
   * So that the app matches my environment without any setting.
   */
  test("the app follows prefers-color-scheme: light", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Boek je hokje/ }))
      .toBeVisible();
    const background = await page.evaluate(() =>
      getComputedStyle(document.body).backgroundColor
    );
    expect(background).toBe("rgb(245, 245, 248)");
  });
});
