import { test } from "../fixtures/auth.ts";
import { OverviewPage } from "../pages/OverviewPage.ts";
import { SettingsPage } from "../pages/SettingsPage.ts";

/**
 * The Tuinkamer is restricted to the Digitale Werkplaats (issue #43): the
 * booking form warns users who did not declare the membership in their
 * settings — the warning never blocks the booking. The board opens on the
 * fixed Wednesday 28 October 2026 (FIXED_NOW); the Tuinkamer that day is
 * booked 09:00-11:00 and 11:00-13:00, so it is free from 13:00.
 */

/**
 * Given I am signed in and did not declare the Digitale Werkplaats
 * membership (the checkbox defaults to off)
 * When I open the booking form for a free slot in the Tuinkamer
 * Then the form warns that the Tuinkamer is gereserveerd voor leden van de
 * Digitale Werkplaats, with a link to the settings page, and the confirm
 * button stays enabled
 * When I switch the form's room to Kletshok 03
 * Then the warning is gone
 * So that good habits are nudged without ever blocking (ADR-0006).
 */
test("User outside the Digitale Werkplaats gets a non-blocking warning when booking the Tuinkamer", async ({ authedPage }) => {
  const overview = await new OverviewPage(authedPage).goto();

  await overview.clickFreeSlot("Tuinkamer", "14:00");
  await overview.assertRestrictedRoomWarningIsShown("Tuinkamer");
  await overview.assertSubmitIsEnabled();

  await overview.selectRoom("Kletshok 03 (03 KH)");
  await overview.assertNoRestrictedRoomWarning();
});

/**
 * Given I am signed in and declared the Digitale Werkplaats membership in
 * my settings
 * When I open the booking form for a free slot in the Tuinkamer
 * Then no restricted-room warning is shown
 * So that members of the Digitale Werkplaats book the Tuinkamer without
 * the warning (#43).
 */
test("User in the Digitale Werkplaats gets no Tuinkamer warning", async ({ authedPage }) => {
  await authedPage.addInitScript(() => {
    // deno-lint-ignore no-window
    window.localStorage.setItem(
      "boekjehokje_in_digitale_werkplaats",
      "true",
    );
  });
  const overview = await new OverviewPage(authedPage).goto();

  await overview.clickFreeSlot("Tuinkamer", "14:00");
  await overview.assertNoRestrictedRoomWarning();
});

/**
 * Given I am signed in on the settings page
 * When I tick "Ik zit in de Digitale Werkplaats" and save
 * Then after a reload the checkbox is still ticked
 * So that the declaration persists for this user on this device (#43).
 */
test("User can declare the Digitale Werkplaats membership on the settings page, persisted across reloads", async ({ authedPage }) => {
  const settings = await new SettingsPage(authedPage).goto();

  await settings.assertDigitaleWerkplaatsChecked(false);
  await settings.checkDigitaleWerkplaats();
  await settings.saveBookerDetails();

  await settings.goto();
  await settings.assertDigitaleWerkplaatsChecked(true);
});
