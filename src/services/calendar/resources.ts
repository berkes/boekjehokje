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
 * Long description of a room, shown as tooltip
 */
export function roomDescription(room: { canonicalName: string }): string {
  return room.canonicalName === UNKNOWN_ROOM
    ? UNKNOWN_ROOM_DESCRIPTION
    : room.canonicalName;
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
