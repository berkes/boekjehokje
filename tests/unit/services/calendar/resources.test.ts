/**
 * Unit tests for shaping rooms into board resource lanes (issue #71)
 *
 * The calendar service layer owns the CalendarResource type: rooms map
 * to lanes with the canonical name as id, the short name as header title
 * and the full description as subtitle/tooltip.
 */
import { assert, assertEquals } from "@std/assert";
import {
  isUnknownRoom,
  roomDescription,
  toCalendarResources,
  UNKNOWN_ROOM,
  UNKNOWN_ROOM_DESCRIPTION,
  withUnknownLast,
} from "../../../../src/services/index.ts";

Deno.test("toCalendarResources maps rooms to lanes with id, short name and description", () => {
  const resources = toCalendarResources([
    { canonicalName: "Kletshok 05", shortName: "05 KH", bookings: [] },
    { canonicalName: UNKNOWN_ROOM, shortName: "?", bookings: [] },
  ]);

  assertEquals(resources, [
    { id: "Kletshok 05", title: "05 KH", description: "Kletshok 05" },
    {
      id: UNKNOWN_ROOM,
      title: "?",
      description: UNKNOWN_ROOM_DESCRIPTION,
    },
  ]);
});

Deno.test("toCalendarResources keeps the order of the rooms", () => {
  const resources = toCalendarResources([
    { canonicalName: "B", shortName: "B", bookings: [] },
    { canonicalName: "A", shortName: "A", bookings: [] },
  ]);

  assertEquals(resources.map((r) => r.id), ["B", "A"]);
});

Deno.test("isUnknownRoom recognizes only the Unknown room", () => {
  assertEquals(isUnknownRoom({ canonicalName: UNKNOWN_ROOM }), true);
  assertEquals(isUnknownRoom({ canonicalName: "Kletshok 05" }), false);
});

Deno.test("withUnknownLast moves the unknown room to the end", () => {
  const rooms = [
    { canonicalName: "Unknown", shortName: "?", bookings: [] },
    { canonicalName: "Kletshok 05", shortName: "05 KH", bookings: [] },
  ];
  assertEquals(withUnknownLast(rooms).map((r) => r.canonicalName), [
    "Kletshok 05",
    "Unknown",
  ]);
});

Deno.test("withUnknownLast keeps the order of the known rooms", () => {
  const rooms = [
    { canonicalName: "Tuinkamer", shortName: "TK", bookings: [] },
    { canonicalName: "Kletshok 05", shortName: "05 KH", bookings: [] },
  ];
  assertEquals(withUnknownLast(rooms).map((r) => r.canonicalName), [
    "Tuinkamer",
    "Kletshok 05",
  ]);
});

Deno.test("withUnknownLast does not change the input rooms", () => {
  const rooms = [
    { canonicalName: "Unknown", shortName: "?", bookings: [] },
    { canonicalName: "Kletshok 05", shortName: "05 KH", bookings: [] },
  ];
  withUnknownLast(rooms);
  assertEquals(rooms.map((r) => r.canonicalName), [
    "Unknown",
    "Kletshok 05",
  ]);
});

Deno.test("roomDescription explains the unknown room", () => {
  const description = roomDescription({ canonicalName: UNKNOWN_ROOM });
  assertEquals(description, UNKNOWN_ROOM_DESCRIPTION);
  assert(description.length > 0);
});

Deno.test("roomDescription uses the canonical name for known rooms", () => {
  assertEquals(
    roomDescription({ canonicalName: "Kletshok 05" }),
    "Kletshok 05",
  );
});
