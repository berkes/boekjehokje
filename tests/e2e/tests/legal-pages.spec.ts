import { expect, test } from "@playwright/test";
import { LandingPage } from "../pages/LandingPage.ts";

/**
 * The public legal pages (issue #44, required by Google for the OAuth
 * client verification): the privacy statement and the terms of service,
 * reachable without logging in and linked from the landing page.
 */

/**
 * Given I am a visitor, not signed in
 * When I open /privacy
 * Then the privacy statement is shown
 * So that I can read what happens with my data before signing in.
 */
test("Visitor can read the privacy statement", async ({ page }) => {
  await page.goto("/privacy");
  await expect(
    page.getByRole("heading", { name: "Privacyverklaring" }),
  ).toBeVisible();
  await expect(page.getByText("Welke gegevens we gebruiken")).toBeVisible();
});

/**
 * Given I am a visitor, not signed in
 * When I open /terms
 * Then the terms of service are shown
 * So that I can read the house rules before booking.
 */
test("Visitor can read the terms of service", async ({ page }) => {
  await page.goto("/terms");
  await expect(
    page.getByRole("heading", { name: "Algemene voorwaarden" }),
  ).toBeVisible();
  await expect(page.getByText("Huisregels")).toBeVisible();
});

/**
 * Given I am a visitor on the landing page
 * Then the page links to the FAQ, the privacy statement and the terms
 * So that the legal pages are easy to find.
 */
test("Landing page links to the FAQ, privacy statement and terms", async ({ page }) => {
  await page.goto("/");
  const landing = await new LandingPage(page).waitUntilShown();
  await expect(
    landing.link("Veelgestelde vragen"),
  ).toHaveAttribute("href", "/faq");
  await expect(landing.link("Privacyverklaring")).toHaveAttribute(
    "href",
    "/privacy",
  );
  await expect(landing.link("Algemene voorwaarden")).toHaveAttribute(
    "href",
    "/terms",
  );
});
