import { test } from "../fixtures/auth.ts";
import { OverviewPage } from "../pages/OverviewPage.ts";

/**
 * After creating a booking, the board follows the booking (issue #60):
 * it switches to the day the booking starts on when that is another day,
 * and reveals the booked room's column when it was hidden. The board
 * opens on the fixed Wednesday 28 October 2026 (FIXED_NOW).
 */

/**
 * Given I am signed in and the board shows Wednesday 28 October 2026
 * When I create a booking in Kletshok 03 that starts tomorrow at 14:00
 * Then after the undo delay the board switches to donderdag 29 oktober
 * 2026, the booked day
 * So that I see my new booking immediately after saving (#60).
 */
test("After creating a booking on another day, the board switches to that day", async ({ authedPage }) => {
  const overview = await new OverviewPage(authedPage).goto();

  await overview.clickFreeSlot("Kletshok 03", "10:30");
  await overview.setDateTime("Van", "2026-10-29T14:00");
  await overview.setDateTime("Tot", "2026-10-29T14:55");
  await overview.submitBookingForm();
  await overview.runPendingActions();

  await overview.assertShowsDay("donderdag 29 oktober 2026");
});

/**
 * Given I am signed in, the board shows Wednesday and I hid the Tuinkamer
 * When I create a booking in the Tuinkamer for today
 * Then after the undo delay the Tuinkamer's column is visible again and
 * the board still shows Wednesday (no jump for a same-day booking)
 * So that I can verify where the booking landed (#60).
 */
test("After creating a booking in a hidden room, that room's column reappears", async ({ authedPage }) => {
  const overview = await new OverviewPage(authedPage).goto();

  await overview.hideRoom("Tuinkamer");
  await overview.assertRoomIsHidden("Tuinkamer");

  await overview.clickFreeSlot("Kletshok 03", "10:30");
  await overview.selectRoom("Tuinkamer (TK)");
  await overview.submitBookingForm();
  await overview.runPendingActions();

  await overview.assertShowsDay("woensdag 28 oktober 2026");
  await overview.assertRoomIsVisible("Tuinkamer");
});
