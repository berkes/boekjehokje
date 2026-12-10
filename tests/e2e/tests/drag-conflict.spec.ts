import { test } from "../fixtures/auth.ts";
import { OverviewPage } from "../pages/OverviewPage.ts";

/**
 * Live conflict feedback while dragging a new booking (issue #49): the
 * swept range is previewed on the board and marked red the moment it
 * overlaps an existing booking of the room — never blocking. The board
 * opens on the fixed Wednesday 28 October 2026 (FIXED_NOW); in Kletshok 03
 * that day Willem books 11:00-13:00 (Manon 14:00-15:00, Anneke 13:00-14:00).
 * The "Nu boeken" blocks cover the whole day from the fixed now of 10:00 on
 * (issue #61), so a create-drag must start on the bare lane before 10:00: we
 * start at 09:00 and sweep down into 14:30, which overlaps those bookings,
 * while a sweep from 09:00 to 09:30 stays free.
 */

/**
 * Given I am signed in and the board shows Kletshok 03 with Manon's
 * booking 14:00-15:00
 * When I drag a new range from 09:00 (bare lane before the fixed now) down
 * to 14:30 and hold the mouse button
 * Then the swept range is previewed on the board and marked red, because
 * it overlaps Willem's booking
 * When I release the drag
 * Then the booking form opens as before, with its overlap alert
 * So that I notice the double booking during the drag already, while
 * still being free to book anyway (ADR-0002, issue #49).
 */
test("While dragging a new range over an existing booking, the swept range is marked red live", async ({ authedPage }) => {
  const overview = await new OverviewPage(authedPage).goto();

  await overview.holdDragFreeRange("Kletshok 03", "09:00", "14:30");
  await overview.assertPreviewIsShownIn("Kletshok 03");
  await overview.assertPreviewConflictIsShownIn("Kletshok 03");
  await overview.releaseDrag();

  await overview.assertOverlapWarningIsShown("Willem");
});

/**
 * Given I am signed in and the board shows Kletshok 03
 * When I drag a new range from 09:00 to 09:30 (free) and hold
 * Then the swept range is previewed but not marked red
 * So that a clean range shows no conflict while dragging (#49).
 */
test("While dragging a new range over free space, the preview is not red", async ({ authedPage }) => {
  const overview = await new OverviewPage(authedPage).goto();

  await overview.holdDragFreeRange("Kletshok 03", "09:00", "09:30");
  await overview.assertPreviewIsShownIn("Kletshok 03");
  await overview.assertPreviewConflictIsNotShownIn("Kletshok 03");
  await overview.releaseDrag();
});
