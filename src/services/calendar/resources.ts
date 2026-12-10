/**
 * Shaping rooms into board resource lanes
 *
 * Pure functions: the calendar service layer owns the CalendarResource
 * type and the mapping from rooms (issue #71), so the board component
 * receives already-shaped, typed resources instead of narrowing the
 * library's generic resources at runtime.
 */
import { UNKNOWN_ROOM, UNKNOWN_ROOM_DESCRIPTION } from "../rooms/index.ts";
import type { CalendarResource, Room } from "./CalendarServicePort.ts";

/**
 * Whether this is the special Unknown room
 */
export function isUnknownRoom(room: { canonicalName: string }): boolean {
  return room.canonicalName === UNKNOWN_ROOM;
}

/**
 * Long description of a room, shown as tooltip
 */
export function roomDescription(room: { canonicalName: string }): string {
  return isUnknownRoom(room) ? UNKNOWN_ROOM_DESCRIPTION : room.canonicalName;
}

/**
 * Rooms in display order: the Unknown room always last (issue #72: the
 * service owns the display order, the board consumes it)
 */
export function withUnknownLast<T extends { canonicalName: string }>(
  rooms: readonly T[],
): T[] {
  return [...rooms].sort((a, b) =>
    isUnknownRoom(a) ? 1 : isUnknownRoom(b) ? -1 : 0
  );
}

/**
 * Shape rooms into board resource lanes: the canonical name as id, the
 * short name as header title, the full description as subtitle/tooltip
 */
export function toCalendarResources(
  rooms: readonly Room[],
): CalendarResource[] {
  return rooms.map((room) => ({
    id: room.canonicalName,
    title: room.shortName,
    description: roomDescription(room),
  }));
}
