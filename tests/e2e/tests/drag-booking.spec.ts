import { test } from "../fixtures/auth.ts";
import { OverviewPage } from "../pages/OverviewPage.ts";

/**
 * Persisting a drag-to-move of an own booking (issue #40). The board
 * opens on the fixed Wednesday 28 October 2026 (FIXED_NOW, day 2 of the
 * mocked week). My editable booking that day is "Stilteruimte - Bèr"
 * 11:00-14:00; its event id in the WireMock stubs is
 * "Stilteruimte - Bèr-2-11:00".
 */

/** My booking on Wednesday, as the board shows it */
const MY_BOOKING = "Stilteruimte - Bèr";

/** Its event id in the WireMock stubs (summary-day-from) */
const MY_EVENT_ID = "Stilteruimte - Bèr-2-11:00";

/**
 * Given I am signed in as Bèr and the board shows my booking
 * "Stilteruimte - Bèr" on Wednesday 11:00-14:00
 * When I drag it to 15:00 in the same room
 * Then after the undo delay a PATCH is sent to the calendar API for event
 * "Stilteruimte - Bèr-2-11:00" with summary "SR | Bèr", start
 * "2026-10-28T15:00:00.000Z" and end "2026-10-28T18:00:00.000Z"
 * So that the moved time is saved to the shared calendar (#40; the write
 * is queued with a timed undo, issue #36).
 */
test("User can drag their own booking to another time, which is patched to the calendar API", async ({ authedPage }) => {
  const overview = await new OverviewPage(authedPage).goto();

  await overview.dragBookingTo(MY_BOOKING, "Stilteruimte", "15:00");
  await overview.runPendingActions();

  await overview.assertBookingWasWritten({
    method: "PATCH",
    eventId: MY_EVENT_ID,
    summary: "SR | Bèr",
    start: "2026-10-28T15:00:00.000Z",
    end: "2026-10-28T18:00:00.000Z",
  });
});

/**
 * Given I am signed in as Bèr and the board shows my booking
 * "Stilteruimte - Bèr" on Wednesday 11:00-14:00
 * When I drag it to 15:00 in Kletshok 03's column
 * Then after the undo delay a PATCH is sent to the calendar API for event
 * "Stilteruimte - Bèr-2-11:00" with summary "03 KH | Bèr", start
 * "2026-10-28T15:00:00.000Z" and end "2026-10-28T18:00:00.000Z"
 * So that the move to another room is saved to the shared calendar
 * (#40): the drop lane retargets the room.
 */
test("User can drag their own booking to another room, which is patched with the new room", async ({ authedPage }) => {
  const overview = await new OverviewPage(authedPage).goto();

  await overview.dragBookingTo(MY_BOOKING, "Kletshok 03", "15:00");
  await overview.runPendingActions();

  await overview.assertBookingWasWritten({
    method: "PATCH",
    eventId: MY_EVENT_ID,
    summary: "03 KH | Bèr",
    start: "2026-10-28T15:00:00.000Z",
    end: "2026-10-28T18:00:00.000Z",
  });
});
