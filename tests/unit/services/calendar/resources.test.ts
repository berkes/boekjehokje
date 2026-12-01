/**
 * Unit tests for shaping rooms into board resource lanes (issue #71)
 *
 * The calendar service layer owns the CalendarResource type: rooms map
 * to lanes with the canonical name as id, the short name as header title
 * and the full description as subtitle/tooltip.
 */
import { assert, assertEquals } from "@std/assert";
import {
  roomDescription,
  toCalendarResources,
  UNKNOWN_ROOM,
  UNKNOWN_ROOM_DESCRIPTION,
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
