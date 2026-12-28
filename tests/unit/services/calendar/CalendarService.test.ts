/**
 * Unit tests for the calendar service
 *
 * The service is tested through its public interface (the
 * CalendarServicePort) with the central fakes from tests/utils: a
 * FakeCalendarEventRepository as the event repository, a FakeClock, and a
 * simple inline permission fake. The interaction with the real permission
 * service is covered by the integration tests in tests/integration.
 */

import { assert, assertEquals, assertRejects } from "@std/assert";
import {
  FakeAuthenticationService,
  FakeCalendarEventRepository,
  FakeClock,
  FakePreferencesService,
  storedEvent,
} from "../../../utils/index.ts";
import type { StoredEvent } from "../../../../src/services/calendar/CalendarEventRepositoryPort.ts";
import { CalendarApiError } from "../../../../src/services/calendar/CalendarEventRepositoryPort.ts";
import { CalendarService } from "../../../../src/services/calendar/CalendarService.ts";
import { EventFormatService } from "../../../../src/services/eventformat/index.ts";
import {
  type BookingUpdate,
  type CalendarAgenda,
  getDayRange,
  MissingCalendarScopeError,
  type NewBooking,
  SessionExpiredError,
} from "../../../../src/services/calendar/CalendarServicePort.ts";
import { withUnknownLast } from "../../../../src/services/calendar/resources.ts";
import type { PermissionServicePort } from "../../../../src/services/permissions/PermissionServicePort.ts";
import { isSameDay } from "../../../../src/services/clock/index.ts";
import { RoomsService } from "../../../../src/services/rooms/index.ts";

/**
 * The day the read tests query: Tuesday 6 October 2026, midday local
 * time, so the queried day is 6 October in every timezone
 */
const DAY = new Date(2026, 9, 6, 12, 0);

/**
 * A local date-time on 2026-10-<day> at "hh:mm", so the fake events land
 * on local days whatever the test runner's timezone
 */
function at(day: number, hhmm: string): Date {
  const [hours, minutes] = hhmm.split(":").map(Number);
  return new Date(2026, 9, day, hours, minutes);
}

/**
 * A permission fake: every booking editable, or none
 */
function permissions(editable: boolean): PermissionServicePort {
  return { may: () => editable };
}

function makeService(
  events: StoredEvent[] = [],
  permissionsPort: PermissionServicePort = permissions(false),
  now: Date = DAY,
  authentication: FakeAuthenticationService = new FakeAuthenticationService(),
  agendas: CalendarAgenda[] = [],
) {
  const clock = new FakeClock(now);
  const repo = new FakeCalendarEventRepository(events, agendas);
  const preferences = new FakePreferencesService();
  const rooms = new RoomsService();
  const service = new CalendarService({
    events: repo,
    agendaList: repo,
    preferences,
    authentication,
    permissions: permissionsPort,
    clock,
    eventFormat: new EventFormatService({ rooms }),
    rooms,
  });
  return { service, repo, clock, authentication, preferences };
}

Deno.test("getAgendas returns the agendas available to the signed-in user", async () => {
  const agendas = [
    { id: "primary", name: "Bèr" },
    { id: "personal@boekjehokje.test", name: "Persoonlijk" },
  ];
  const { service } = makeService([], undefined, DAY, undefined, agendas);

  assertEquals(await service.getAgendas(), agendas);
});

Deno.test("getDayRange returns the local midnight-to-midnight range of the day", () => {
  const range = getDayRange(DAY);

  assert(isSameDay(range.start, DAY), "Start should be on the queried day");
  assertEquals(range.start.getHours(), 0, "Start should be midnight");
  assertEquals(range.start.getMinutes(), 0);
  assertEquals(range.start.getSeconds(), 0);
  assertEquals(range.start.getMilliseconds(), 0);

  assert(isSameDay(range.end, DAY), "End should be on the queried day");
  assertEquals(range.end.getHours(), 23, "End should be the day's last hour");
  assertEquals(range.end.getMinutes(), 59);
  assertEquals(range.end.getSeconds(), 59);
  assertEquals(range.end.getMilliseconds(), 999);

  assertEquals(
    range.end.getTime() - range.start.getTime(),
    24 * 60 * 60 * 1000 - 1,
    "The range should span the whole day",
  );
});

Deno.test("getDay fetches the events of the range of the given day", async () => {
  const { service, repo } = makeService([
    storedEvent(
      "event-1",
      "05 kletshok - Peter",
      at(6, "10:00"),
      at(6, "11:00"),
    ),
  ]);

  await service.getDay(DAY);

  assertEquals(repo.fetches, [getDayRange(DAY)]);
});

Deno.test("getDay without argument fetches today, per the clock", async () => {
  const { service, repo } = makeService([], undefined, DAY);

  await service.getDay();

  assertEquals(repo.fetches.length, 1);
  const range = repo.fetches[0];
  assert(isSameDay(range.start, DAY), "the range starts today");
  assertEquals(range.start.getHours(), 0, "at midnight");
  assert(isSameDay(range.end, DAY), "the range ends today");
  assertEquals(range.end.getHours(), 23, "at the day's end");
});

Deno.test("getDay includes bookings that start the previous day and end on the day", async () => {
  const { service } = makeService([
    // Starts the day before, ends on the queried day: included
    storedEvent(
      "night-before",
      "Kletshok 05 - Peter",
      at(5, "23:00"),
      at(6, "01:00"),
    ),
    // Entirely on the day before: excluded
    storedEvent(
      "day-before",
      "Kletshok 05 - Sanne",
      at(5, "10:00"),
      at(5, "11:00"),
    ),
    // During the queried day: included
    storedEvent(
      "during",
      "Kletshok 05 - Fatima",
      at(6, "10:00"),
      at(6, "11:00"),
    ),
    // Starts on the queried day, ends the next day: included
    storedEvent(
      "night-after",
      "Kletshok 05 - Ozan",
      at(6, "23:00"),
      at(7, "01:00"),
    ),
    // Entirely on the day after: excluded
    storedEvent(
      "day-after",
      "Kletshok 05 - Jorien",
      at(7, "10:00"),
      at(7, "11:00"),
    ),
  ]);

  const rooms = await service.getDay(DAY);
  const bookings = rooms.flatMap((room) => room.bookings);

  assertEquals(
    bookings.map((b) => b.id).sort(),
    ["during", "night-after", "night-before"],
    "only the bookings overlapping the queried day are served",
  );
});

Deno.test("getDay keeps the event's htmlLink on the booking, null when the source has none", async () => {
  const { service } = makeService([
    storedEvent(
      "event-1",
      "05 kletshok - Peter",
      at(6, "10:00"),
      at(6, "11:00"),
      {
        htmlLink: "https://calendar.google.com/calendar/event?eid=abc123",
      },
    ),
    storedEvent(
      "event-2",
      "Stilteruimte - Sanne",
      at(6, "12:00"),
      at(6, "13:00"),
    ),
  ]);

  const rooms = await service.getDay(DAY);
  const bookings = rooms.flatMap((room) => room.bookings);

  assertEquals(bookings.length, 2);
  assertEquals(
    bookings.find((booking) => booking.id === "event-1")?.htmlLink,
    "https://calendar.google.com/calendar/event?eid=abc123",
  );
  assertEquals(
    bookings.find((booking) => booking.id === "event-2")?.htmlLink,
    null,
    "an event without htmlLink yields null on the booking",
  );
});

Deno.test("getDay exposes the event description as the booking's contact, null when the event has none", async () => {
  const { service } = makeService([
    storedEvent(
      "event-1",
      "05 kletshok - Peter",
      at(6, "10:00"),
      at(6, "11:00"),
      { description: "peter@example.com" },
    ),
    storedEvent(
      "event-2",
      "Stilteruimte - Sanne",
      at(6, "12:00"),
      at(6, "13:00"),
    ),
  ]);

  const rooms = await service.getDay(DAY);
  const bookings = rooms.flatMap((room) => room.bookings);

  assertEquals(
    bookings.find((booking) => booking.id === "event-1")?.contact,
    "peter@example.com",
  );
  assertEquals(
    bookings.find((booking) => booking.id === "event-2")?.contact,
    null,
    "an event without description yields null on the booking",
  );
});

Deno.test("getDay skips events on the ignore list", async () => {
  const { service } = makeService([
    storedEvent(
      "blocking-1",
      "C3 workshopruimte Team NYMA makersplaats",
      at(6, "09:00"),
      at(6, "17:00"),
    ),
    storedEvent(
      "event-1",
      "05 kletshok - Peter",
      at(6, "10:00"),
      at(6, "11:00"),
    ),
  ]);

  const rooms = await service.getDay(DAY);

  const bookings = rooms.flatMap((room) => room.bookings);
  assertEquals(bookings.length, 1, "Only the normal event should remain");
  assertEquals(bookings[0].id, "event-1");
  assertEquals(
    rooms.find((room) => room.canonicalName === "Kletshok 05")?.bookings
      .length,
    1,
  );
});

Deno.test("getDay ignores inloopuurtje and bakwagen events", async () => {
  const { service } = makeService([
    storedEvent(
      "inloop-1",
      "Inloopuurtje huurders",
      at(6, "09:00"),
      at(6, "17:00"),
    ),
    storedEvent(
      "bakwagen-1",
      "Bakwagen C3 bezet",
      at(6, "09:00"),
      at(6, "17:00"),
    ),
    storedEvent(
      "event-1",
      "05 kletshok - Peter",
      at(6, "10:00"),
      at(6, "11:00"),
    ),
  ]);

  const rooms = await service.getDay(DAY);

  const bookings = rooms.flatMap((room) => room.bookings);
  assertEquals(bookings.length, 1, "Only the normal event should remain");
  assertEquals(bookings[0].id, "event-1");
});

Deno.test("getDay ignores any summary containing workshopruimte or torenkamer", async () => {
  const { service } = makeService([
    storedEvent(
      "ws-1",
      "Workshopruimte - Peter",
      at(6, "09:00"),
      at(6, "10:00"),
    ),
    storedEvent(
      "tk-1",
      "Torenkamer WT-04 I EV's NYMA",
      at(6, "11:00"),
      at(6, "12:00"),
    ),
    storedEvent(
      "event-1",
      "05 kletshok - Peter",
      at(6, "10:00"),
      at(6, "11:00"),
    ),
  ]);

  const rooms = await service.getDay(DAY);

  const bookings = rooms.flatMap((room) => room.bookings);
  assertEquals(bookings.length, 1, "Only the normal event should remain");
  assertEquals(bookings[0].id, "event-1");
});

Deno.test("getDay groups events per room and routes unmatched ones to Unknown", async () => {
  const { service } = makeService([
    storedEvent(
      "event-1",
      "05 kletshok - Peter",
      at(6, "10:00"),
      at(6, "11:00"),
    ),
    storedEvent("event-2", "Tuinkamer - Sanne", at(6, "12:00"), at(6, "13:00")),
    storedEvent(
      "event-3",
      "Werkplaats overleg - Griet",
      at(6, "14:00"),
      at(6, "15:00"),
    ),
  ]);

  const rooms = await service.getDay(DAY);

  // Every room is served, also without bookings, in display order:
  // sorted by canonical name, the Unknown room last (issue #72)
  assertEquals(rooms.length, new RoomsService().all().length);
  const byName = new Map(rooms.map((room) => [room.canonicalName, room]));
  const sortedNames = [...new RoomsService().all()]
    .map((room) => room.canonicalName)
    .sort((a, b) => a.localeCompare(b));
  assertEquals(
    rooms.map((room) => room.canonicalName),
    withUnknownLast(sortedNames.map((name) => ({ canonicalName: name })))
      .map((room) => room.canonicalName),
  );
  assertEquals(byName.get("Kletshok 05")?.shortName, "05 KH");
  assertEquals(byName.get("Kletshok 05")?.bookings.map((b) => b.id), [
    "event-1",
  ]);
  assertEquals(byName.get("Tuinkamer")?.bookings.map((b) => b.id), ["event-2"]);
  assertEquals(
    byName.get("Unknown")?.bookings[0].booker,
    "Werkplaats overleg - Griet",
  );
  assertEquals(
    byName.get("Kletshok 03")?.bookings.length,
    0,
    "rooms without bookings are served empty",
  );
});

Deno.test("getDay marks bookings editable exactly when the permission service says so", async () => {
  const events = [
    storedEvent("event-1", "Kletshok 05 - Bèr", at(6, "10:00"), at(6, "11:00")),
    storedEvent(
      "event-2",
      "Kletshok 05 - Sanne",
      at(6, "12:00"),
      at(6, "13:00"),
    ),
  ];

  const editable = await makeService(events, permissions(true)).service.getDay(
    DAY,
  );
  assert(
    editable.flatMap((room) => room.bookings).every((b) => b.editable),
    "all bookings editable when the permission service allows",
  );

  const readOnly = await makeService(events, permissions(false)).service.getDay(
    DAY,
  );
  assert(
    readOnly.flatMap((room) => room.bookings).every((b) => !b.editable),
    "all bookings read-only when the permission service denies",
  );
});

Deno.test("createBooking writes the standardized event format to the repository", async () => {
  const { service, repo } = makeService();

  const booking: NewBooking = {
    room: "Kletshok 03",
    booker: "Bèr",
    contact: "ber@boekjehokje.test",
    start: new Date("2026-10-28T10:00:00Z"),
    end: new Date("2026-10-28T10:55:00Z"),
  };

  const created = await service.createBooking(booking);

  assertEquals(repo.writes.length, 1);
  assertEquals(repo.writes[0].kind, "create");
  assertEquals(repo.writes[0].draft, {
    summary: "03 KH | Bèr",
    description: "ber@boekjehokje.test",
    start: new Date("2026-10-28T10:00:00Z"),
    end: new Date("2026-10-28T10:55:00Z"),
  });

  // The stored event is parsed back into domain language (round-trip)
  assertEquals(created.id, repo.writes[0].eventId);
  assertEquals(created.room, "Kletshok 03");
  assertEquals(created.booker, "Bèr");
  assertEquals(created.start, new Date("2026-10-28T10:00:00Z"));
  assertEquals(created.end, new Date("2026-10-28T10:55:00Z"));
});

Deno.test("createBooking duplicates the same draft to the selected personal agenda", async () => {
  const { service, repo, preferences } = makeService();
  preferences.savePersonalAgendaId("personal@boekjehokje.test");
  const booking: NewBooking = {
    room: "Kletshok 03",
    booker: "Bèr",
    contact: "ber@boekjehokje.test",
    start: new Date("2026-10-28T10:00:00Z"),
    end: new Date("2026-10-28T10:55:00Z"),
  };

  await service.createBooking(booking);

  assertEquals(repo.writes.length, 2);
  assertEquals(repo.writes[0].agendaId, undefined);
  assertEquals(repo.writes[1].agendaId, "personal@boekjehokje.test");
  assertEquals(repo.writes[1].draft, repo.writes[0].draft);
  assertEquals(repo.writes[1].draft, {
    summary: "03 KH | Bèr",
    description: "ber@boekjehokje.test",
    start: new Date("2026-10-28T10:00:00Z"),
    end: new Date("2026-10-28T10:55:00Z"),
  });
});

Deno.test("updateBooking stores the standardized event format onto the existing event", async () => {
  const { service, repo, preferences } = makeService();
  preferences.savePersonalAgendaId("personal@boekjehokje.test");

  const update: BookingUpdate = {
    id: "event-1",
    room: "Tuinkamer",
    booker: "Bèr",
    contact: "",
    start: new Date("2026-10-28T12:00:00Z"),
    end: new Date("2026-10-28T13:00:00Z"),
  };

  const updated = await service.updateBooking(update);

  assertEquals(repo.writes, [{
    kind: "update",
    eventId: "event-1",
    draft: {
      summary: "TK | Bèr",
      start: new Date("2026-10-28T12:00:00Z"),
      end: new Date("2026-10-28T13:00:00Z"),
    },
  }]);
  assertEquals(updated.id, "event-1");
  assertEquals(updated.room, "Tuinkamer");
  assertEquals(updated.booker, "Bèr");
});

Deno.test("deleteBooking deletes the event through the repository", async () => {
  const { service, repo, preferences } = makeService([
    storedEvent(
      "event-1",
      "05 kletshok - Peter",
      at(6, "10:00"),
      at(6, "11:00"),
    ),
  ]);
  preferences.savePersonalAgendaId("personal@boekjehokje.test");

  await service.deleteBooking("event-1");

  assertEquals(repo.writes, [{ kind: "delete", eventId: "event-1" }]);
  assertEquals(repo.stored, [], "the event is gone from the repository");
});

Deno.test("write operations propagate non-auth repository errors to the caller", async () => {
  const { service, repo } = makeService();
  repo.createEvent = () =>
    Promise.reject(new CalendarApiError("server error", 500));

  const booking: NewBooking = {
    room: "Kletshok 03",
    booker: "Bèr",
    contact: "",
    start: new Date("2026-10-28T10:00:00Z"),
    end: new Date("2026-10-28T10:55:00Z"),
  };

  await assertRejects(
    () => service.createBooking(booking),
    CalendarApiError,
    "server error",
  );
});

Deno.test("a 403 on a write throws MissingCalendarScopeError, not the raw API error, and never triggers a silent refresh", async () => {
  const authentication = new FakeAuthenticationService();
  const { service, repo } = makeService([], undefined, DAY, authentication);
  let calls = 0;
  repo.createEvent = () => {
    calls++;
    return Promise.reject(
      new CalendarApiError(
        "Google Calendar API request failed: 403 - Request had insufficient authentication scopes.",
        403,
      ),
    );
  };
  const booking: NewBooking = {
    room: "Kletshok 03",
    booker: "Bèr",
    contact: "",
    start: new Date("2026-10-28T10:00:00Z"),
    end: new Date("2026-10-28T10:55:00Z"),
  };

  const error = await assertRejects(
    () => service.createBooking(booking),
    MissingCalendarScopeError,
  );

  assertEquals(calls, 1, "no retry: a silent refresh cannot grant the scope");
  assertEquals(
    authentication.refreshCount,
    0,
    "no silent refresh is attempted on a 403",
  );
  assert(
    !error.message.includes("Google"),
    "the raw API message must not leak",
  );
});

Deno.test("a 403 on fetch (load) also throws MissingCalendarScopeError", async () => {
  const authentication = new FakeAuthenticationService();
  const { service, repo } = makeService([], undefined, DAY, authentication);
  repo.fetchError = new CalendarApiError(
    "Google Calendar API request failed: 403 - Request had insufficient authentication scopes.",
    403,
  );

  const error = await assertRejects(
    () => service.getDay(DAY),
    MissingCalendarScopeError,
  );

  assertEquals(repo.fetches.length, 1, "no retry on a 403");
  assertEquals(authentication.refreshCount, 0);
  assert(
    !error.message.includes("Google"),
    "the raw API message must not leak",
  );
});

Deno.test("a 403 on the retry after a successful 401 refresh throws MissingCalendarScopeError", async () => {
  const authentication = new FakeAuthenticationService();
  const { service, repo } = makeService([], undefined, DAY, authentication);
  let calls = 0;
  repo.fetchError = new CalendarApiError("Unauthorized", 401);
  authentication.refreshSession = () => {
    calls++;
    repo.fetchError = new CalendarApiError("Forbidden", 403);
    return Promise.resolve(true);
  };

  await assertRejects(
    () => service.getDay(DAY),
    MissingCalendarScopeError,
  );

  assertEquals(calls, 1, "the session was refreshed once");
  assertEquals(repo.fetches.length, 2, "the fetch was retried once");
});

Deno.test("a 401 on fetch silently re-establishes the session and retries the fetch once", async () => {
  const authentication = new FakeAuthenticationService();
  const { service, repo } = makeService(
    [storedEvent(
      "event-1",
      "05 kletshok - Peter",
      at(6, "10:00"),
      at(6, "11:00"),
    )],
    undefined,
    DAY,
    authentication,
  );
  repo.fetchError = new CalendarApiError("Unauthorized", 401);
  // The silent refresh succeeds and the retry goes through
  authentication.refreshSession = () => {
    repo.fetchError = null;
    return Promise.resolve(true);
  };

  const rooms = await service.getDay(DAY);

  assertEquals(repo.fetches.length, 2, "the fetch is retried exactly once");
  assertEquals(
    rooms.flatMap((room) => room.bookings).map((b) => b.id),
    ["event-1"],
  );
});

Deno.test("a 401 with an unrecoverable session throws SessionExpiredError, not the raw API error", async () => {
  const authentication = new FakeAuthenticationService();
  authentication.refreshSucceeds = false;
  const { service, repo } = makeService([], undefined, DAY, authentication);
  repo.fetchError = new CalendarApiError(
    "Google Calendar API request failed: 401 - Request had invalid authentication credentials.",
    401,
  );

  const error = await assertRejects(
    () => service.getDay(DAY),
    SessionExpiredError,
  );

  assertEquals(repo.fetches.length, 1, "no retry without a fresh session");
  assertEquals(authentication.refreshCount, 1);
  assert(
    !error.message.includes("Google"),
    "the raw API message must not leak",
  );
});

Deno.test("a 401 on the retry after a successful refresh also throws SessionExpiredError", async () => {
  const { service, repo, authentication } = makeService();
  repo.fetchError = new CalendarApiError("Unauthorized", 401);

  await assertRejects(() => service.getDay(DAY), SessionExpiredError);

  assertEquals(repo.fetches.length, 2, "a single retry after the refresh");
  assertEquals(authentication.refreshCount, 1);
});

Deno.test("non-401 repository errors propagate unchanged and never trigger a refresh", async () => {
  const { service, repo, authentication } = makeService();
  repo.fetchError = new CalendarApiError("Server error", 500);

  await assertRejects(
    () => service.getDay(DAY),
    CalendarApiError,
    "Server error",
  );

  assertEquals(authentication.refreshCount, 0);
  assertEquals(repo.fetches.length, 1);
});

Deno.test("write operations recover from a 401 the same way", async () => {
  const authentication = new FakeAuthenticationService();
  const { service, repo } = makeService([], undefined, DAY, authentication);
  const booking: NewBooking = {
    room: "Kletshok 03",
    booker: "Bèr",
    contact: "",
    start: new Date("2026-10-28T10:00:00Z"),
    end: new Date("2026-10-28T10:55:00Z"),
  };
  const unauthorized = new CalendarApiError("Unauthorized", 401);
  let calls = 0;
  const originalCreate = repo.createEvent.bind(repo);
  repo.createEvent = (draft) => {
    calls++;
    if (calls === 1) return Promise.reject(unauthorized);
    return originalCreate(draft);
  };

  const created = await service.createBooking(booking);

  assertEquals(calls, 2, "the write is retried once after the refresh");
  assertEquals(authentication.refreshCount, 1);
  assertEquals(created.room, "Kletshok 03");
});
