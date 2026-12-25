import { expect, type Locator, type Page } from "@playwright/test";
import {
  DEFAULT_PENDING_ACTION_DELAY_MS,
  type PendingActionKind,
} from "../../../src/services/index.ts";
import { SettingsPage } from "./SettingsPage.ts";

/**
 * The rooms of the makersplaats and their column headers on the board.
 */
const ROOM_COLUMNS: Readonly<Record<string, string>> = {
  "Kletshok 03": "03 KH",
  "Kletshok 04": "04 KH",
  "Kletshok 05": "05 KH",
  "Stilteruimte": "SR",
  "Tuinkamer": "TK",
  "Vergaderruimte C3": "VG C3",
};

/**
 * The group that collects bookings without a matching room.
 */
const UNMATCHED_GROUP = "Unknown";

/**
 * Geometry of the board's time axis: the first hour shown and the
 * pixels per hour, so tests can click the lane at a concrete time.
 */
const HOUR_HEIGHT_PX = 48;

/**
 * The booking form as it opens from a selected free slot.
 */
interface BookingFormValues {
  /** Room shown in the select, e.g. "Kletshok 03 (03 KH)" */
  room: string;
  /** Value of the "Van" field, e.g. "2026-10-28T10:00" */
  from: string;
  /** Value of the "Tot" field */
  to: string;
  /** Value of the editable "Boeker" field */
  booker: string;
  /** Value of the disabled "Samenvatting" preview */
  summary: string;
}

/**
 * A write request (POST/PATCH/DELETE) the app sent to the calendar
 * events endpoint, with its JSON body as the calendar API receives it.
 */
interface CalendarWrite {
  method: string;
  /** Decoded request path, e.g. "/calendar/v3/calendars/x/events/evt-1" */
  path: string;
  body: unknown;
}

/**
 * The week overview: the board with the room columns, the bookings, the
 * day toolbar and the booking details.
 *
 * Tests pass the concrete rooms, bookings and labels they expect; the
 * page objects know how the app shows them: the selectors, the terms of
 * the details list, the shapes of the labels.
 */
export class OverviewPage {
  private readonly page: Page;
  /**
   * The write requests (POST/PATCH/DELETE on .../events) seen so far,
   * with their parsed JSON bodies (DELETE carries none).
   */
  private readonly calendarWrites: CalendarWrite[] = [];

  constructor(page: Page) {
    this.page = page;
    page.on("request", (request) => {
      const method = request.method();
      if (method !== "POST" && method !== "PATCH" && method !== "DELETE") {
        return;
      }
      if (
        !/\/calendars\/[^/]+\/events(\/[^/?]+)?$/.test(
          new URL(request.url()).pathname,
        )
      ) {
        return;
      }
      let body: unknown = null;
      try {
        body = request.postDataJSON();
      } catch {
        body = null;
      }
      this.calendarWrites.push({
        method,
        path: decodeURIComponent(new URL(request.url()).pathname),
        body,
      });
    });
  }

  /**
   * Open the week overview.
   */
  async goto(): Promise<this> {
    await this.page.goto("/");
    await expect(this.toolbar().or(this.errorState())).toBeVisible();
    return this;
  }

  /**
   * Move the board one day forward.
   */
  async nextDay(): Promise<this> {
    await this.page.getByRole("button", { name: "Volgende" }).click();
    return this;
  }

  /**
   * Assert the window is scrolled so the 08:00 hour tick (the start of
   * business hours) sits at the top of the viewport, right below the
   * sticky room header — not 00:00.
   */
  async assertScrolledToBusinessHoursStart(): Promise<void> {
    await expect.poll(
      () => this.page.evaluate(() => globalThis.scrollY),
      "the window scrolled past midnight",
    ).toBeGreaterThan(6 * HOUR_HEIGHT_PX);
    await expect.poll(
      () =>
        this.page.evaluate(() => {
          const tick = document.querySelectorAll('[data-slot="hourTick"]')[8];
          return tick
            ? tick.getBoundingClientRect().top
            : Number.POSITIVE_INFINITY;
        }),
      "the 08:00 tick is at the top of the viewport",
    ).toBeLessThanOrEqual(80);
  }

  /**
   * Move the board one day back.
   */
  async previousDay(): Promise<this> {
    await this.page.getByRole("button", { name: "Vorige" }).click();
    return this;
  }

  /**
   * Move the board back to today.
   */
  async goToToday(): Promise<this> {
    await this.page.getByRole("button", { name: "Vandaag" }).click();
    return this;
  }

  /**
   * Toggle the collapsible navigation block (the chevron in its
   * expanded/collapsed state, review of #63).
   */
  async toggleNavigation(): Promise<this> {
    await this.navigationToggle().click();
    return this;
  }

  /**
   * Assert the navigation block is expanded: the chevron says so and
   * the previous/today/next and day buttons are visible.
   */
  async assertNavigationIsOpen(): Promise<void> {
    await expect(this.navigationToggle()).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await expect(
      this.page.getByRole("button", { name: "Vorige" }),
    ).toBeVisible();
    await expect(
      this.page.getByRole("button", { name: "Vandaag" }),
    ).toBeVisible();
    await expect(
      this.page.getByRole("button", { name: "Volgende" }),
    ).toBeVisible();
    // The day buttons of the current week, labelled with the full date
    await expect(
      this.page.getByRole("button", { name: "maandag 26 oktober 2026" }),
    ).toBeVisible();
  }

  /**
   * Assert the navigation block is collapsed: the chevron says so and
   * the navigation buttons are hidden.
   */
  async assertNavigationIsClosed(): Promise<void> {
    await expect(this.navigationToggle()).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    await expect(
      this.page.getByRole("button", { name: "Vandaag" }),
    ).toBeHidden();
  }

  /**
   * Press a day button of the expanded navigation block. The day
   * buttons carry the full date as their accessible name; when the
   * label matches the shown day too, the day button is the last match
   * (the long date button in the header comes first).
   */
  async selectDay(label: string): Promise<this> {
    await this.page.getByRole("button", { name: label }).last().click();
    return this;
  }

  /**
   * Assert a day button with the given full-date label is offered in the
   * navigation block (issue #62: the buttons show the selected week).
   */
  async assertDayButtonIsOffered(label: string): Promise<void> {
    await expect(
      this.page.getByRole("button", { name: label }).last(),
    ).toBeVisible();
  }

  /**
   * Tap the long date in the navigation header; it jumps to today. The
   * header's date button is the first button carrying that name.
   */
  async tapLongDate(label: string): Promise<this> {
    await this.page.getByRole("button", { name: label }).first().click();
    return this;
  }

  /**
   * Assert no empty <header> element is rendered (review of #63).
   */
  async assertNoEmptyHeader(): Promise<void> {
    await expect(this.page.locator("header:empty")).toHaveCount(0);
  }

  /**
   * Assert the page fits the viewport width: no horizontal scrolling in
   * portrait mode (issue #63).
   */
  async assertBoardFitsViewport(): Promise<void> {
    const fits = await this.page.evaluate(() => {
      const doc = document.documentElement;
      const board = document.querySelector('[data-slot="header"]')
        ?.parentElement ?? null;
      return doc.scrollWidth <= globalThis.innerWidth &&
        (board === null || board.scrollWidth <= board.clientWidth + 1);
    });
    expect(fits, "the page overflows the viewport horizontally").toBe(true);
  }

  /**
   * Assert the room header row sticks below the app bar while the window
   * scrolls: the board has no internal scroll anymore, the page scrolls
   * (issue #63, updated for the single window scroller).
   */
  async assertRoomHeaderIsSticky(): Promise<void> {
    const header = this.page.locator('[data-slot="header"]');
    await expect(header).toBeVisible();
    const before = await header.boundingBox();
    await this.page.evaluate(() => globalThis.scrollTo(0, 600));
    const after = await header.boundingBox();
    const scrollY = await this.page.evaluate(() => globalThis.scrollY);
    expect(scrollY, "the window scrolled").toBeGreaterThan(0);
    expect(before, "header has no box before scrolling").not.toBeNull();
    expect(after, "header has no box after scrolling").not.toBeNull();
    expect(
      after?.y ?? 0,
      "the room header row did not stick to the top while the window scrolled",
    ).toBeLessThanOrEqual(57); // sticky top: 56px, right below the app bar
    await expect(header).toBeVisible();
  }

  /**
   * Hide a room's column and its bookings.
   */
  async hideRoom(room: string): Promise<this> {
    await this.roomChip(room).click();
    return this;
  }

  /**
   * Show a hidden room's column and bookings again.
   */
  async showRoom(room: string): Promise<this> {
    await this.roomChip(room).click();
    return this;
  }

  /**
   * Hide the group of bookings without a matching room.
   */
  async hideUnmatchedBookings(): Promise<this> {
    await this.roomChip(UNMATCHED_GROUP).click();
    return this;
  }

  /**
   * Open the details of the given booking.
   */
  async openBookingDetails(booking: string): Promise<this> {
    await this.bookingBar(booking).click();
    await expect(this.detailsTerm("Beschrijving")).toBeVisible();
    return this;
  }

  /**
   * Close the booking details.
   */
  async closeBookingDetails(): Promise<this> {
    await this.page.getByRole("button", { name: "Sluiten" }).click();
    return this;
  }

  /**
   * Try loading the overview again after an error.
   */
  async retryLoading(): Promise<this> {
    await this.page.getByRole("button", { name: "Opnieuw proberen" }).click();
    await expect(this.toolbar()).toBeVisible();
    return this;
  }

  /**
   * Continue to the settings page through the profile menu.
   * The overview auto-scrolls to business hours on load, which hides
   * the app bar (hide on scroll) — scroll back to the top first and
   * let the app bar's slide transition finish: the fixed page clock
   * freezes CSS transitions, so after runPendingActions advanced it,
   * the transition timers need a nudge to complete.
   */
  async openSettingsViaProfileMenu(): Promise<SettingsPage> {
    const profileButton = this.page.getByRole("button", {
      name: "Instellingen openen",
    });
    await this.page.evaluate(() => globalThis.scrollTo(0, 0));
    // The fixed page clock freezes the app bar's slide transition, so
    // nudge the clock until the transition timers ran and the app bar
    // is shown again and at rest
    for (let attempt = 0; attempt < 3; attempt++) {
      await this.page.waitForTimeout(100);
      await this.page.clock.runFor(1_000);
    }
    await expect(profileButton).toBeVisible();
    await profileButton.click();
    await this.page.getByRole("menuitem", { name: "Mijn account" }).click();
    return await new SettingsPage(this.page).waitUntilOpen();
  }

  /**
   * Assert every room of the makersplaats appears on the board.
   */
  async assertShowsAllRooms(): Promise<void> {
    for (const room of Object.keys(ROOM_COLUMNS)) {
      await this.assertShowsRoom(room);
    }
  }

  /**
   * Assert a room appears on the board.
   */
  async assertShowsRoom(room: string): Promise<void> {
    await expect(this.roomColumn(room)).toBeVisible();
    await expect(this.roomChip(room)).toBeVisible();
  }

  /**
   * Assert a booking is on the board.
   */
  async assertShowsBooking(booking: string): Promise<void> {
    await expect(this.bookingBar(booking)).toBeVisible();
  }

  /**
   * Assert a booking is not on the board.
   */
  async assertShowsNoBooking(booking: string): Promise<void> {
    await expect(this.bookingBar(booking)).toHaveCount(0);
  }

  /**
   * Assert a room's column and bookings are gone from the board.
   */
  async assertRoomIsHidden(room: string): Promise<void> {
    await expect(this.roomColumn(room)).toHaveCount(0);
    await expect(this.bookingsOfRoom(room)).toHaveCount(0);
  }

  /**
   * Assert a room's column and bookings are on the board.
   */
  async assertRoomIsVisible(room: string): Promise<void> {
    await expect(this.roomColumn(room)).toBeVisible();
    await expect(this.bookingsOfRoom(room).first()).toBeVisible();
  }

  /**
   * Assert the board shows the given day.
   */
  async assertShowsDay(label: string): Promise<void> {
    await expect(this.dayLabel()).toHaveText(label);
  }

  /**
   * Assert the overview shows its error state.
   */
  async assertShowsError(): Promise<void> {
    await expect(this.errorState()).toBeVisible();
    await expect(
      this.page.getByRole("button", { name: "Opnieuw proberen" }),
    ).toBeVisible();
  }

  /**
   * Assert the group of bookings without a matching room is on the
   * board, set apart from the named rooms.
   */
  async assertShowsUnmatchedGroup(): Promise<void> {
    await expect(this.unmatchedGroup()).toHaveCount(2);
  }

  /**
   * Assert the group of unmatched bookings is hidden from the board.
   */
  async assertUnmatchedGroupIsHidden(): Promise<void> {
    await expect(this.unmatchedGroup()).toHaveCount(1);
  }

  /**
   * Assert the details describe the given booking.
   */
  async assertDetailsDescribe(booking: string): Promise<void> {
    await expect(this.detailsTerm("Beschrijving")).toBeVisible();
    await expect(this.page.getByText(booking)).toBeVisible();
  }

  /**
   * Assert the details show who made the booking.
   */
  async assertShowsBooker(name: string, email: string): Promise<void> {
    await expect(this.detailsTerm("Door")).toBeVisible();
    await expect(this.page.getByText(`${name} <${email}>`)).toBeVisible();
    await expect(
      this.page.getByRole("heading", { name: new RegExp(name) }),
    ).toBeVisible();
  }

  /**
   * Assert the details show the room of the booking.
   */
  async assertShowsRoomOfBooking(
    room: string,
    shortName: string,
  ): Promise<void> {
    await expect(this.detailsTerm("Ruimte")).toBeVisible();
    await expect(this.page.getByText(`${room} (${shortName})`)).toBeVisible();
  }

  /**
   * Assert the details show how long the booking lasts.
   */
  async assertShowsDuration(duration: string): Promise<void> {
    await expect(this.detailsTerm("Duur")).toBeVisible();
    await expect(this.page.getByText(duration)).toBeVisible();
  }

  /**
   * Assert the booking details are closed.
   */
  async assertBookingDetailsAreClosed(): Promise<void> {
    await expect(this.detailsTerm("Beschrijving")).toBeHidden();
  }

  /**
   * Assert tapping an own booking opens the edit form, which carries the
   * delete button (issue #63: no action icons on the bar anymore).
   */
  async assertBookingIsEditable(booking: string): Promise<void> {
    const bar = this.bookingBar(booking);
    await expect(bar).toBeVisible();
    await bar.click();
    await expect(
      this.page.getByRole("heading", { name: "Boeking bewerken" }),
    ).toBeVisible();
    await expect(
      this.page.getByRole("button", { name: "Verwijderen" }),
    ).toBeVisible();
    await this.closeBookingDetails();
  }

  /**
   * Assert tapping someone else's booking opens the details only, with
   * no delete button anywhere (ADR-0004, issue #63).
   */
  async assertBookingIsReadOnly(booking: string): Promise<void> {
    const bar = this.bookingBar(booking);
    await expect(bar).toBeVisible();
    await bar.click();
    await expect(this.detailsTerm("Beschrijving")).toBeVisible();
    await expect(
      this.page.getByRole("heading", { name: "Boeking bewerken" }),
    ).toHaveCount(0);
    await expect(
      this.page.getByRole("button", { name: "Verwijderen" }),
    ).toHaveCount(0);
    await this.closeBookingDetails();
  }

  /**
   * Click a free slot in a room's column at the given time ("HH:mm").
   */
  async clickFreeSlot(room: string, at: string): Promise<this> {
    const point = await this.slotPoint(room, at);
    await this.page.mouse.click(point.x, point.y);
    return this;
  }

  /**
   * Drag a free range in a room's column, from "HH:mm" to "HH:mm".
   */
  async dragFreeRange(room: string, from: string, to: string): Promise<this> {
    const start = await this.slotPoint(room, from);
    const end = await this.slotPoint(room, to);
    await this.page.mouse.move(start.x, start.y);
    await this.page.mouse.down();
    await this.page.mouse.move(end.x, end.y, { steps: 8 });
    await this.page.mouse.up();
    return this;
  }

  /**
   * Drag a free range in a room's column from "HH:mm" to "HH:mm" and keep
   * holding the mouse button down, so a test can assert the live drag
   * preview (issue #49) before releasing.
   */
  async holdDragFreeRange(
    room: string,
    from: string,
    to: string,
  ): Promise<this> {
    // Scroll both times into view first (slotPoint scrolls), then measure
    // both points in that final scroll state: the start must land on the
    // bare lane (not on a free-slot button), so its coordinate may not be
    // stale from an earlier scroll position
    await this.slotPoint(room, from);
    await this.slotPoint(room, to);
    const start = await this.lanePoint(room, from);
    const end = await this.lanePoint(room, to);
    await this.page.mouse.move(start.x, start.y);
    await this.page.mouse.down();
    await this.page.mouse.move(end.x, end.y, { steps: 8 });
    return this;
  }

  /**
   * Release a held drag (the mouse button goes up).
   */
  async releaseDrag(): Promise<this> {
    await this.page.mouse.up();
    return this;
  }

  /**
   * Drag a booking's bar to a time ("HH:mm") in a room's lane — the same
   * room for a time move, another room for a room move (issue #40). The
   * bar is grabbed near its top edge, so the drop point becomes the new
   * start and the booking keeps its duration.
   */
  async dragBookingTo(
    booking: string,
    room: string,
    at: string,
  ): Promise<this> {
    // Scroll the target time into view first, so the bar and the drop
    // point are measured in the same scroll state (slotPoint scrolls the
    // window; a bar box measured before it would be stale)
    const target = await this.slotPoint(room, at);
    const bar = this.bookingBar(booking);
    const barBox = await bar.boundingBox();
    if (!barBox) {
      throw new Error(`Booking bar not found on the board: ${booking}`);
    }
    await this.page.mouse.move(barBox.x + barBox.width / 2, barBox.y + 2);
    await this.page.mouse.down();
    await this.page.mouse.move(target.x, target.y, { steps: 10 });
    await this.page.mouse.up();
    return this;
  }

  /**
   * Assert the live drag preview in a room's lane is marked as conflicting
   * with an existing booking (issue #49): exactly one preview block, red.
   */
  async assertPreviewConflictIsShownIn(room: string): Promise<void> {
    const preview = this.page.locator(
      `[data-resource-id="${room}"] [data-slot-preview="true"]`,
    );
    await expect(preview).toHaveCount(1);
    await expect(
      this.page.locator(
        `[data-resource-id="${room}"] [data-slot-preview="true"][data-slot-conflict="true"]`,
      ),
    ).toHaveCount(1);
  }

  /**
   * Assert the live drag preview in a room's lane is not conflicting
   * (issue #49).
   */
  async assertPreviewConflictIsNotShownIn(room: string): Promise<void> {
    await expect(
      this.page.locator(
        `[data-resource-id="${room}"] [data-slot-preview="true"][data-slot-conflict="true"]`,
      ),
    ).toHaveCount(0);
  }

  /**
   * Assert the create booking form is open with the given pre-filled values.
   */
  async assertBookingFormIsOpen(values: BookingFormValues): Promise<void> {
    await this.assertFormIsOpen("Nieuwe boeking", values);
  }

  /**
   * Assert the edit form is open, prefilled with the booking's values.
   */
  async assertEditFormIsOpen(values: BookingFormValues): Promise<void> {
    await this.assertFormIsOpen("Boeking bewerken", values);
  }

  /**
   * Assert the form with the given title is open with the given values.
   */
  private async assertFormIsOpen(
    title: string,
    values: BookingFormValues,
  ): Promise<void> {
    await expect(this.page.getByRole("heading", { name: title })).toBeVisible();
    await expect(this.roomSelect()).toHaveText(values.room);
    await expect(this.page.getByLabel("Van")).toHaveValue(values.from);
    await expect(this.page.getByLabel("Tot")).toHaveValue(values.to);
    const booker = this.page.getByLabel("Boeker");
    await expect(booker).toHaveValue(values.booker);
    await expect(booker).toBeEditable();
    const summary = this.page.getByLabel("Samenvatting");
    await expect(summary).toHaveValue(values.summary);
    await expect(summary).toBeDisabled();
  }

  /**
   * Assert the room select offers exactly the given room labels
   * ("full name (short name)"), without the Unknown group.
   */
  async assertRoomOptions(labels: string[]): Promise<void> {
    await this.roomSelect().click();
    const options = this.page.getByRole("option");
    await expect(options).toHaveCount(labels.length);
    for (const label of labels) {
      await expect(this.page.getByRole("option", { name: label }))
        .toBeVisible();
    }
    await expect(
      this.page.getByRole("option", { name: /Unknown/ }),
    ).toHaveCount(0);
    await this.page.keyboard.press("Escape");
  }

  /**
   * Pick another room in the booking form's select.
   */
  async selectRoom(label: string): Promise<this> {
    await this.roomSelect().click();
    await this.page.getByRole("option", { name: label }).click();
    return this;
  }

  /**
   * Fill the editable booker name field of the booking form (issue #18).
   */
  async fillBooker(name: string): Promise<this> {
    await this.page.getByLabel("Boeker").fill(name);
    return this;
  }

  /**
   * Fill the contact field of the booking form.
   */
  async fillContact(contact: string): Promise<this> {
    await this.page.getByLabel("Contact").fill(contact);
    return this;
  }

  /**
   * Assert the booking form's contact field is pre-filled with the given
   * value (the last-used contact from the preferences, issue #18).
   */
  async assertContactPrefilled(contact: string): Promise<void> {
    await expect(this.page.getByLabel("Contact")).toHaveValue(contact);
  }

  /**
   * Confirm the create booking form.
   */
  async submitBookingForm(): Promise<this> {
    await this.page.getByRole("button", { name: "Boeking aanmaken" }).click();
    return this;
  }

  /**
   * Confirm the edit form.
   */
  async submitEditForm(): Promise<this> {
    await this.page.getByRole("button", { name: "Boeking bijwerken" }).click();
    return this;
  }

  /**
   * Tap a booking's bar: for an own booking this opens the edit form
   * (issue #63's context-aware tap).
   */
  async clickEditOn(booking: string): Promise<this> {
    await this.bookingBar(booking).click();
    return this;
  }

  /**
   * Delete a booking through the edit form's "Verwijderen" button: tap
   * the bar to open the edit form, then press the button (issue #63).
   */
  async clickDeleteOn(booking: string): Promise<this> {
    await this.clickEditOn(booking);
    await this.page.getByRole("button", { name: "Verwijderen" }).click();
    return this;
  }

  /**
   * Assert the booking form is closed.
   */
  async assertBookingFormIsClosed(): Promise<void> {
    await expect(this.bookingFormTitle()).toBeHidden();
  }

  /**
   * Assert no delete button is offered anywhere (read-only context).
   */
  async assertNoDeleteButton(): Promise<void> {
    await expect(
      this.page.getByRole("button", { name: "Verwijderen" }),
    ).toHaveCount(0);
  }

  /**
   * Assert the edit form carries the delete button.
   */
  async assertDeleteButtonIsOffered(): Promise<void> {
    await expect(
      this.page.getByRole("button", { name: "Verwijderen" }),
    ).toBeVisible();
  }

  /**
   * Assert the form shows an alert (MUI Alert, role="alert") matching the
   * given text.
   */
  private async assertAlertIsShown(pattern: RegExp): Promise<void> {
    await expect(
      this.page.getByRole("alert").filter({ hasText: pattern }),
    ).toBeVisible();
  }

  /**
   * Assert the form warns in an alert that there is no five-minute margin
   * to an adjacent booking (ADR-0006: encouraged, never enforced).
   */
  async assertMarginWarningIsShown(): Promise<void> {
    await this.assertAlertIsShown(
      /geen 5 minuten tussen deze en een aansluitende boeking/i,
    );
  }

  /**
   * Assert the form warns in an alert that the room is restricted to the
   * Digitale Werkplaats (issue #43), with a link to the settings page.
   * The warning never blocks: the submit button stays enabled.
   */
  async assertRestrictedRoomWarningIsShown(room: string): Promise<void> {
    const alert = this.page.getByRole("alert").filter({
      hasText: new RegExp(`de ${room} is gereserveerd`),
    });
    await expect(alert).toBeVisible();
    await expect(
      alert.getByRole("link", { name: "instellingen" }),
    ).toHaveAttribute("href", "/settings");
  }

  /**
   * Assert the form shows no restricted-room warning (issue #43).
   */
  async assertNoRestrictedRoomWarning(): Promise<void> {
    await expect(
      this.page.getByRole("alert").filter({
        hasText: /gereserveerd voor leden van de Digitale Werkplaats/,
      }),
    ).toHaveCount(0);
  }

  /**
   * Assert the form warns in an alert that the range overlaps the named
   * bookings (issue #16: overlaps are warned about, never blocked).
   */
  async assertOverlapWarningIsShown(...bookingNames: string[]): Promise<void> {
    const names = bookingNames.map((name) =>
      `"${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`
    ).join(", ");
    await this.assertAlertIsShown(new RegExp(`overlapt met ${names}`));
  }

  /**
   * Assert a free-slot block conflicting with an existing booking is
   * marked in a room's lane (issue #16).
   */
  async assertConflictSlotIsShownIn(room: string): Promise<void> {
    await expect(
      this.page.locator(
        `[data-resource-id="${room}"] [data-slot-conflict="true"]`,
      ),
    ).toHaveCount(1);
  }

  /**
   * Assert the given number of booking bars in a room's lane are marked
   * as conflicting with another booking (issue #16).
   */
  async assertConflictBookingsIn(room: string, count: number): Promise<void> {
    await expect(
      this.page.locator(
        `[data-resource-id="${room}"] [data-booking-conflict="true"]`,
      ),
    ).toHaveCount(count);
  }

  /**
   * The bookable free-slot blocks ("Nu boeken") painted in a room's lane.
   */
  async assertFreeSlotCount(room: string, count: number): Promise<void> {
    await expect(this.freeSlotBlocks(room)).toHaveCount(count);
  }

  /**
   * Assert the selected free-slot block is highlighted in a room's lane.
   */
  async assertSelectedSlotIsHighlighted(room: string): Promise<void> {
    await expect(
      this.page.locator(
        `[data-resource-id="${room}"] [data-slot-selected="true"]`,
      ),
    ).toHaveCount(1);
  }

  /**
   * Assert a preview block (the form's current draft) is shown in a room's
   * lane.
   */
  async assertPreviewSlotIsShownIn(room: string): Promise<void> {
    await expect(
      this.page.locator(
        `[data-resource-id="${room}"] [data-slot-preview="true"]`,
      ),
    ).toHaveCount(1);
  }

  /**
   * Assert no preview block is shown in a room's lane.
   */
  async assertNoPreviewSlotIn(room: string): Promise<void> {
    await expect(
      this.page.locator(
        `[data-resource-id="${room}"] [data-slot-preview="true"]`,
      ),
    ).toHaveCount(0);
  }

  /**
   * Assert no preview block is shown anywhere on the board.
   */
  async assertNoPreviewSlotAnywhere(): Promise<void> {
    await expect(this.page.locator('[data-slot-preview="true"]')).toHaveCount(
      0,
    );
  }

  /**
   * Assert all free-slot blocks in a room's lane are disabled.
   */
  async assertAllSlotsDisabled(room: string): Promise<void> {
    const total = await this.freeSlotBlocks(room).count();
    await expect(
      this.page.locator(
        `[data-resource-id="${room}"] [data-slot-disabled="true"]`,
      ),
    ).toHaveCount(total);
  }

  /**
   * Assert no free-slot block in a room's lane is disabled.
   */
  async assertNoSlotIsDisabled(room: string): Promise<void> {
    await expect(
      this.page.locator(
        `[data-resource-id="${room}"] [data-slot-disabled="true"]`,
      ),
    ).toHaveCount(0);
  }

  /**
   * Assert the form warns in an alert that the booking is very long
   * (> 3 hours).
   */
  async assertLongBookingWarningIsShown(): Promise<void> {
    await this.assertAlertIsShown(/deze boeking is erg lang/i);
  }

  /**
   * Assert the form shows an error alert that Van must be before Tot.
   */
  async assertInvertedRangeWarningIsShown(): Promise<void> {
    await this.assertAlertIsShown(/Van moet vóór Tot liggen/i);
  }

  /**
   * Assert the confirm button is enabled.
   */
  async assertSubmitIsEnabled(): Promise<void> {
    await expect(
      this.page.getByRole("button", { name: "Boeking aanmaken" }),
    ).toBeEnabled();
  }

  /**
   * Click the free-slot block at the given index in a room's lane.
   */
  async clickFreeSlotBlock(room: string, index: number): Promise<this> {
    await this.freeSlotBlocks(room).nth(index).click();
    return this;
  }

  /**
   * Set a datetime field of the booking form ("Van" or "Tot").
   */
  async setDateTime(label: "Van" | "Tot", value: string): Promise<this> {
    await this.page.getByLabel(label).fill(value);
    return this;
  }

  /**
   * Assert the confirm button is disabled.
   */
  async assertSubmitIsDisabled(): Promise<void> {
    await expect(
      this.page.getByRole("button", { name: "Boeking aanmaken" }),
    ).toBeDisabled();
  }

  /**
   * Assert the app wrote a booking event to the calendar API with these
   * values, in the standardized event format (summary "short name |
   * booker", contact in the description, RFC 3339 start/end).
   */
  async assertBookingWasWritten(expected: {
    method?: string;
    /** Event id the write targets (in the request path), when known */
    eventId?: string;
    calendarId?: string;
    summary: string;
    description?: string;
    start: string;
    end: string;
  }): Promise<void> {
    await expect.poll(
      () => {
        for (const write of this.calendarWrites) {
          if (expected.method && write.method !== expected.method) continue;
          if (
            expected.calendarId &&
            !write.path.includes(`/calendars/${expected.calendarId}/events`)
          ) {
            continue;
          }
          if (
            expected.eventId &&
            !write.path.endsWith(`/events/${expected.eventId}`)
          ) continue;
          const event = write.body as {
            summary?: string;
            description?: string;
            start?: { dateTime?: string };
            end?: { dateTime?: string };
          } | null;
          if (!event || typeof event !== "object") continue;
          if (event.summary !== expected.summary) continue;
          if ((event.description ?? "") !== (expected.description ?? "")) {
            continue;
          }
          if (event.start?.dateTime !== expected.start) continue;
          if (event.end?.dateTime !== expected.end) continue;
          return true;
        }
        return false;
      },
      { timeout: 5000 },
    ).toBe(true);
  }

  /**
   * Assert the app sent a DELETE for the given event id to the calendar
   * API (delete carries no request body).
   */
  async assertBookingWasDeleted(eventId: string): Promise<void> {
    await expect.poll(
      () =>
        this.calendarWrites.some(
          (write) =>
            write.method === "DELETE" &&
            write.path.endsWith(`/events/${eventId}`),
        ),
      { timeout: 5000 },
    ).toBe(true);
  }

  /**
   * Let the undo delay pass: advance the fixed page clock past the
   * pending-action delay, so queued writes are performed (issue #36),
   * and wait out the settle — a performed write reloads the board (and
   * its scroll-to-business-hours), which must finish, and its
   * transition timers must run, before the test interacts with the
   * board again: the fixed clock freezes them otherwise.
   */
  async runPendingActions(): Promise<this> {
    await this.page.clock.runFor(DEFAULT_PENDING_ACTION_DELAY_MS);
    await expect(this.toolbar().or(this.errorState())).toBeVisible();
    await this.page.waitForTimeout(100);
    await this.page.clock.runFor(1_000);
    return this;
  }

  /**
   * Assert no write (POST/PATCH/DELETE) reached the calendar API at all.
   */
  async assertNoCalendarWrites(): Promise<void> {
    await expect.poll(() => this.calendarWrites.length, { timeout: 500 })
      .toBe(0);
  }

  /**
   * Assert the undo toast shows the queued message for the action on the
   * room label, with the "Ongedaan maken" action offered (issue #36).
   */
  async assertQueuedToastIsShown(
    label: string,
    kind: PendingActionKind,
  ): Promise<void> {
    await expect(this.pendingActionToast()).toContainText(
      this.pendingActionMessage(label, kind, "queued"),
    );
    await this.assertUndoIsOffered();
  }

  /**
   * Assert the undo button carries a progress fill that grows as the clock
   * advances (issue #36): advancing 5 of the 15 delay seconds must grow
   * the fill by about a third.
   */
  async assertUndoProgressFillsUp(): Promise<void> {
    const fill = this.page.getByTestId("undo-progress-fill");
    const widthOf = (): Promise<number> =>
      fill.evaluate((el) => parseFloat((el as HTMLElement).style.width) || 0);
    const before = await widthOf();
    await this.page.clock.runFor(5_000);
    await expect.poll(widthOf, { timeout: 5000 }).toBeGreaterThan(before + 25);
  }

  /**
   * Assert the undo toast shows the performed message for the action on
   * the room label (the write succeeded after the delay, issue #36).
   */
  async assertPerformedToastIsShown(
    label: string,
    kind: PendingActionKind,
  ): Promise<void> {
    const toast = this.pendingActionToast();
    await expect(toast).toContainText(
      this.pendingActionMessage(label, kind, "performed"),
    );
    await expect(toast).not.toContainText("wordt");
  }

  /**
   * Assert the undo toast shows the cancelled message for the action on
   * the room label (issue #36).
   */
  async assertCancelledToastIsShown(
    label: string,
    kind: PendingActionKind,
  ): Promise<void> {
    await expect(this.pendingActionToast()).toContainText(
      this.pendingActionMessage(label, kind, "cancelled"),
    );
  }

  /**
   * Assert the "Ongedaan maken" action is offered in the undo toast.
   */
  async assertUndoIsOffered(): Promise<void> {
    await expect(
      this.page.getByRole("button", { name: "Ongedaan maken" }),
    ).toBeVisible();
  }

  /**
   * Press "Ongedaan maken" in the undo toast: cancels every pending
   * action (issue #36).
   */
  async clickUndo(): Promise<this> {
    await this.page.getByRole("button", { name: "Ongedaan maken" }).click();
    return this;
  }

  /**
   * The undo toast: the alert inside the snackbar (the booking form's
   * warning alerts live outside the snackbar).
   */
  private pendingActionToast(): Locator {
    return this.page.locator(".MuiSnackbar-root").getByRole("alert");
  }

  /**
   * The toast's message for a pending action on the room label, in the
   * app's Dutch UI language: queued, performed or cancelled (issue #36).
   */
  private pendingActionMessage(
    label: string,
    kind: PendingActionKind,
    phase: "queued" | "performed" | "cancelled",
  ): string {
    const subject = `Boeking "${label}"`;
    if (phase === "queued") {
      if (kind === "create") return `${subject} wordt aangemaakt.`;
      if (kind === "update") return `${subject} wordt bijgewerkt.`;
      return `${subject} wordt verwijderd.`;
    }
    if (phase === "performed") {
      if (kind === "create") return `${subject} is aangemaakt.`;
      if (kind === "update") return `${subject} is bijgewerkt.`;
      return `${subject} is verwijderd.`;
    }
    if (kind === "create") return `${subject} aanmaken is geannuleerd.`;
    if (kind === "update") return `${subject} bijwerken is geannuleerd.`;
    return `${subject} verwijderen is geannuleerd.`;
  }

  /**
   * The toolbar of the loaded overview: proof the board is up. The
   * chevron of the collapsible navigation block is visible on every
   * viewport, expanded or not (review of #63).
   */
  private toolbar(): Locator {
    return this.navigationToggle();
  }

  /**
   * The chevron toggling the collapsible navigation block.
   */
  private navigationToggle(): Locator {
    return this.page.getByRole("button", { name: "Kalendernavigatie" });
  }

  /**
   * The error state of the overview.
   */
  private errorState(): Locator {
    return this.page.getByText("Fout:", { exact: false });
  }

  /**
   * The bar of one booking on the board.
   */
  private bookingBar(booking: string): Locator {
    return this.page.locator(`button [title="${booking}"]`);
  }

  /**
   * The booking bars of one room.
   */
  private bookingsOfRoom(room: string): Locator {
    return this.page.locator(`button [title^="${room} -"]`);
  }

  /**
   * The chip toggling a room's column. Chips show the room's short,
   * number-first label (issue #63), so they are told apart from the
   * board's column headers by role: a chip is a button.
   */
  private roomChip(room: string): Locator {
    const label = room === UNMATCHED_GROUP
      ? UNMATCHED_GROUP
      : ROOM_COLUMNS[room];
    if (label === undefined) {
      throw new Error(`Unknown room: ${room}`);
    }
    return this.page.getByRole("button", { name: label, exact: true });
  }

  /**
   * The column header cell of a room on the board (super-calendar's
   * resourceLabel slot), showing the short name.
   */
  private roomColumn(room: string): Locator {
    const column = ROOM_COLUMNS[room];
    if (column === undefined && room !== UNMATCHED_GROUP) {
      throw new Error(`Unknown room: ${room}`);
    }
    const label = room === UNMATCHED_GROUP ? UNMATCHED_GROUP : column!;
    return this.page
      .locator('[data-slot="resourceLabel"]')
      .getByText(label, { exact: true });
  }

  /**
   * The group of unmatched bookings: its chip and its board column.
   */
  private unmatchedGroup(): Locator {
    return this.page.getByText(UNMATCHED_GROUP, { exact: true });
  }

  /**
   * The label showing the selected day.
   */
  private dayLabel(): Locator {
    return this.page.locator('[aria-live="polite"]');
  }

  /**
   * A term of the booking details.
   */
  private detailsTerm(term: string): Locator {
    return this.page.getByText(term, { exact: true });
  }

  /**
   * The title of the booking form in the sidebar: "Nieuwe boeking" in
   * create mode, "Boeking bewerken" in edit mode.
   */
  private bookingFormTitle(): Locator {
    return this.page.getByRole("heading", {
      name: /^(Nieuwe boeking|Boeking bewerken)$/,
    });
  }

  /**
   * The room select of the booking form.
   */
  private roomSelect(): Locator {
    return this.page.getByRole("combobox", { name: "Ruimte" });
  }

  /**
   * The free-slot blocks painted in a room's lane.
   */
  private freeSlotBlocks(room: string): Locator {
    return this.page.locator(
      `[data-resource-id="${room}"] [title="Nu boeken"]`,
    );
  }

  /**
   * Assert the live drag preview in a room's lane is shown (issue #49).
   */
  async assertPreviewIsShownIn(room: string): Promise<void> {
    await expect(
      this.page.locator(
        `[data-resource-id="${room}"] [data-slot-preview="true"]`,
      ),
    ).toHaveCount(1);
  }

  /**
   * The viewport point of a time ("HH:mm") in a room's lane, without
   * scrolling: the lane's bounding box already accounts for the board's
   * scroll position, so the time axis maps directly onto its height.
   */
  private async lanePoint(
    room: string,
    hhmm: string,
  ): Promise<{ x: number; y: number }> {
    const lane = this.page.locator(`[data-resource-id="${room}"]`);
    const [hours, minutes] = hhmm.split(":").map(Number);
    const offsetPx = (hours * 60 + minutes) / 60 * HOUR_HEIGHT_PX;
    const rect = await lane.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width };
    });
    return { x: rect.x + rect.width / 2, y: rect.y + offsetPx };
  }

  /**
   * The viewport point of a time ("HH:mm") in a room's lane. The lane's
   * bounding box already accounts for the board's scroll position, so the
   * time axis maps directly onto its height.
   */
  private async slotPoint(
    room: string,
    hhmm: string,
  ): Promise<{ x: number; y: number }> {
    const lane = this.page.locator(`[data-resource-id="${room}"]`);
    const [hours, minutes] = hhmm.split(":").map(Number);
    const offsetPx = (hours * 60 + minutes) / 60 *
      HOUR_HEIGHT_PX;
    // Scroll the board so the target time is comfortably inside the
    // viewport, then map the time axis onto the lane's bounding box
    const rect = await lane.evaluate((el, offset) => {
      let scroller: Element | null = el.parentElement;
      while (scroller && scroller.scrollHeight <= scroller.clientHeight) {
        scroller = scroller.parentElement;
      }
      if (scroller) {
        scroller.scrollTop = Math.max(0, offset - 100);
      }
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width };
    }, offsetPx);
    return {
      x: rect.x + rect.width / 2,
      y: rect.y + offsetPx,
    };
  }
}
