/**
 * Unit tests for the free-slot block computation
 *
 * Verifies ADR-0006 on the board: 55-minute blocks across the whole day
 * (issue #61 — bookable slots exist outside business hours too; the
 * 08:00-18:00 window is only the board's highlight), starting five minutes
 * after a preceding booking and ending five minutes before a following
 * one, with multi-hour free ranges split into multiple blocks.
 */
import { assertEquals } from "@std/assert";
import {
  BUSINESS_END_HOUR,
  BUSINESS_START_HOUR,
  dayWindow,
  freeSlotBlocks,
  SLOT_BLOCK_MINUTES,
} from "../../../../src/components/calendar/freeSlots.ts";

const DAY = new Date(2026, 9, 28, 12, 0, 0); // Wednesday 28 October 2026

function at(hours: number, minutes = 0): Date {
  return new Date(2026, 9, 28, hours, minutes, 0, 0);
}

/** The slot ranges whose start lies in [fromHour, toHour) */
function rangesBetween(
  slots: { start: Date; end: Date }[],
  fromHour: number,
  toHour: number,
): string[] {
  return ranges(
    slots.filter(
      (s) => s.start.getHours() >= fromHour && s.start.getHours() < toHour,
    ),
  );
}

function ranges(slots: { start: Date; end: Date }[]): string[] {
  return slots.map((s) => {
    // an end at midnight is 24:00 of the slot's day
    const endHour = s.end.getDate() !== s.start.getDate()
      ? 24
      : s.end.getHours();
    return `${s.start.getHours()}:${
      String(s.start.getMinutes()).padStart(2, "0")
    }-${endHour}:${String(s.end.getMinutes()).padStart(2, "0")}`;
  });
}

/** All 24 hourly 55-minute blocks of a free day: 0:00-0:55 .. 23:00-23:55 */
const FULL_DAY = Array.from(
  { length: 24 },
  (_, h) => `${h}:00-${h}:55`,
);

Deno.test("freeSlotBlocks of an empty room covers the whole day in 55-minute blocks (issue #61)", () => {
  const slots = freeSlotBlocks([], DAY, at(0));

  assertEquals(SLOT_BLOCK_MINUTES, 55);
  // business hours remain only the board's highlight window
  assertEquals(BUSINESS_START_HOUR, 8);
  assertEquals(BUSINESS_END_HOUR, 18);
  assertEquals(ranges(slots), FULL_DAY);
});

Deno.test("dayWindow defaults to the whole day and is configurable", () => {
  const whole = dayWindow(DAY);
  assertEquals(whole.start, at(0));
  assertEquals(whole.end.getDate(), DAY.getDate() + 1, "ends at 24:00");
  assertEquals(whole.end.getHours(), 0);

  const business = dayWindow(DAY, BUSINESS_START_HOUR, BUSINESS_END_HOUR);
  assertEquals(business.start, at(8));
  assertEquals(business.end, at(18));
});

Deno.test("a free range spanning multiple hours splits into multiple 55-minute blocks", () => {
  // room booked 8:00-9:55: free before it 0:00-7:55, after it 10:00-24:00
  const slots = freeSlotBlocks([{ start: at(8), end: at(9, 55) }], DAY, at(0));

  assertEquals(ranges(slots), [
    ...Array.from({ length: 8 }, (_, h) => `${h}:00-${h}:55`),
    ...Array.from({ length: 14 }, (_, i) => `${10 + i}:00-${10 + i}:55`),
  ]);
});

Deno.test("blocks before a booking end five minutes before its start", () => {
  const slots = freeSlotBlocks([{ start: at(11), end: at(13) }], DAY, at(0));

  // the last block before the 11:00 booking is 10:00-10:55
  assertEquals(ranges(slots).filter((r) => r.startsWith("10:")), [
    "10:00-10:55",
  ]);
  assertEquals(ranges(slots).some((r) => r.startsWith("11:")), false);
});

Deno.test("blocks after a booking start five minutes after its end", () => {
  const slots = freeSlotBlocks([{ start: at(11), end: at(13) }], DAY, at(0));

  assertEquals(rangesBetween(slots, 11, 13), []);
  assertEquals(rangesBetween(slots, 13, 18), [
    "13:05-14:00",
    "14:05-15:00",
    "15:05-16:00",
    "16:05-17:00",
    "17:05-18:00",
  ]);
});

Deno.test("overlapping bookings are merged into one gap", () => {
  const slots = freeSlotBlocks(
    [
      { start: at(10), end: at(12) },
      { start: at(11), end: at(13) },
    ],
    DAY,
    at(0),
  );

  assertEquals(rangesBetween(slots, 9, 14), [
    "9:00-9:55",
    "13:05-14:00",
  ]);
});

Deno.test("the five-minute margin applies at any hour, also outside business hours (issue #61)", () => {
  // a booking early in the day (before business hours) leaves its margin
  const slots = freeSlotBlocks([{ start: at(6), end: at(9) }], DAY, at(0));

  assertEquals(rangesBetween(slots, 0, 10), [
    "0:00-0:55",
    "1:00-1:55",
    "2:00-2:55",
    "3:00-3:55",
    "4:00-4:55",
    "5:00-5:55",
    "9:05-10:00",
  ]);
});

Deno.test("a free gap shorter than 55 minutes after the margin yields no block", () => {
  // bookings 10:00-10:30 and 11:00-12:00 -> the 10:35-10:55 gap fits no block
  const slots = freeSlotBlocks(
    [
      { start: at(10), end: at(10, 30) },
      { start: at(11), end: at(12) },
    ],
    DAY,
    at(0),
  );

  assertEquals(rangesBetween(slots, 10, 11), []);
  assertEquals(rangesBetween(slots, 9, 13), [
    "9:00-9:55",
    "12:05-13:00",
  ]);
});

Deno.test("free-slot blocks that end at or before now do not render", () => {
  // now = 10:00: the 0:00 .. 9:00 blocks are past, the 10:00 block is not
  const slots = freeSlotBlocks([], DAY, at(10));

  assertEquals(ranges(slots), FULL_DAY.slice(10));
});

Deno.test("a custom window limits the blocks (per-room hours can pass their own)", () => {
  const slots = freeSlotBlocks([], DAY, at(0), dayWindow(DAY, 8, 18));

  assertEquals(ranges(slots), [
    "8:00-8:55",
    "9:00-9:55",
    "10:00-10:55",
    "11:00-11:55",
    "12:00-12:55",
    "13:00-13:55",
    "14:00-14:55",
    "15:00-15:55",
    "16:00-16:55",
    "17:00-17:55",
  ]);
});

Deno.test("freeSlotBlocks does not mutate the bookings", () => {
  const bookings = [{ start: at(11), end: at(13) }];
  freeSlotBlocks(bookings, DAY, at(0));

  assertEquals(bookings, [{ start: at(11), end: at(13) }]);
});
