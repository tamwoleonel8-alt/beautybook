import { describe, expect, it } from "vitest";
import {
  addCalendarDays,
  getAvailableBookingStarts,
  getBookingTimeBlocks,
  getParisDateString,
  getParisMinutesOfDay,
  getParisWeekday,
  isValidDateString,
  parisDateTimeToUtc,
} from "./booking-time";

describe("booking time helpers", () => {
  it("validates real calendar dates", () => {
    expect(isValidDateString("2026-12-28")).toBe(true);
    expect(isValidDateString("2026-02-29")).toBe(false);
    expect(isValidDateString("28-12-2026")).toBe(false);
  });

  it("adds calendar days across month boundaries", () => {
    expect(addCalendarDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("maps Paris dates and weekdays correctly", () => {
    const start = parisDateTimeToUtc("2026-12-28", "09:30");
    expect(start).not.toBeNull();
    expect(getParisDateString(start!)).toBe("2026-12-28");
    expect(getParisMinutesOfDay(start!)).toBe(570);
    expect(getParisWeekday("2026-12-28")).toBe(1);
  });

  it("creates 15-minute blocks for a rounded booking duration", () => {
    const start = new Date("2026-12-28T09:30:00.000Z");
    expect(getBookingTimeBlocks(start, 50)).toEqual([
      new Date("2026-12-28T09:30:00.000Z"),
      new Date("2026-12-28T09:45:00.000Z"),
      new Date("2026-12-28T10:00:00.000Z"),
      new Date("2026-12-28T10:15:00.000Z"),
    ]);
  });

  it("excludes past starts and occupied blocks", () => {
    const now = parisDateTimeToUtc("2026-12-28", "10:00")!;
    const firstBusyStart = parisDateTimeToUtc("2026-12-28", "11:15")!;
    const starts = getAvailableBookingStarts({
      date: "2026-12-28",
      periods: [{ startTime: "09:00", endTime: "12:00" }],
      durationMinutes: 45,
      busyBlocks: new Set([firstBusyStart.getTime()]),
      now,
    });

    expect(starts.map((start) => getParisMinutesOfDay(start))).not.toContain(600);
    expect(starts.map((start) => getParisMinutesOfDay(start))).not.toContain(675);
    expect(starts.every((start) => start > now)).toBe(true);
  });
});
