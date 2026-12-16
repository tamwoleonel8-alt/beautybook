const BOOKING_TIME_ZONE = "Europe/Paris";
export const BOOKING_INCREMENT_MINUTES = 15;
export const BOOKING_HORIZON_DAYS = 30;

const parisFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: BOOKING_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

type ParisDateParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
};

function getParisParts(date: Date): ParisDateParts {
  const values = Object.fromEntries(parisFormatter.formatToParts(date).map(({ type, value }) => [type, value]));
  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
    hour: Number(values.hour),
    minute: Number(values.minute),
  };
}

function formatDate({ year, month, day }: ParisDateParts): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function getParisDateString(date: Date): string {
  return formatDate(getParisParts(date));
}

export function isValidDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function addCalendarDays(dateString: string, days: number): string {
  const date = new Date(`${dateString}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function getParisWeekday(dateString: string): number {
  const weekday = new Date(`${dateString}T12:00:00.000Z`).getUTCDay();
  return weekday === 0 ? 7 : weekday;
}

export function parisDateTimeToUtc(dateString: string, timeString: string): Date | null {
  if (!isValidDateString(dateString) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(timeString)) return null;

  const [year, month, day] = dateString.split("-").map(Number);
  const [hour, minute] = timeString.split(":").map(Number);
  const targetAsUtc = Date.UTC(year, month - 1, day, hour, minute);
  const guessedParts = getParisParts(new Date(targetAsUtc));
  const representedAsUtc = Date.UTC(
    guessedParts.year,
    guessedParts.month - 1,
    guessedParts.day,
    guessedParts.hour,
    guessedParts.minute,
  );
  const result = new Date(targetAsUtc - (representedAsUtc - targetAsUtc));
  const verifiedParts = getParisParts(result);

  if (
    verifiedParts.year !== year ||
    verifiedParts.month !== month ||
    verifiedParts.day !== day ||
    verifiedParts.hour !== hour ||
    verifiedParts.minute !== minute
  ) return null;

  return result;
}

export function getParisMinutesOfDay(date: Date): number {
  const { hour, minute } = getParisParts(date);
  return hour * 60 + minute;
}

export function getParisDayBounds(dateString: string): { start: Date; end: Date } | null {
  const start = parisDateTimeToUtc(dateString, "00:00");
  const end = parisDateTimeToUtc(addCalendarDays(dateString, 1), "00:00");
  return start && end ? { start, end } : null;
}

export function getBookingTimeBlocks(start: Date, durationMinutes: number): Date[] {
  const blockCount = Math.ceil(durationMinutes / BOOKING_INCREMENT_MINUTES);
  return Array.from({ length: blockCount }, (_, index) =>
    new Date(start.getTime() + index * BOOKING_INCREMENT_MINUTES * 60_000),
  );
}

export function getAvailableBookingStarts({
  date,
  periods,
  durationMinutes,
  busyBlocks,
  now = new Date(),
}: {
  date: string;
  periods: Array<{ startTime: string; endTime: string }>;
  durationMinutes: number;
  busyBlocks: Set<number>;
  now?: Date;
}): Date[] {
  const reservedMinutes = Math.ceil(durationMinutes / BOOKING_INCREMENT_MINUTES) * BOOKING_INCREMENT_MINUTES;
  const starts: Date[] = [];

  for (const period of periods) {
    const [startHour, startMinute] = period.startTime.split(":").map(Number);
    const [endHour, endMinute] = period.endTime.split(":").map(Number);
    const periodStart = startHour * 60 + startMinute;
    const periodEnd = endHour * 60 + endMinute;
    const firstStart = Math.ceil(periodStart / BOOKING_INCREMENT_MINUTES) * BOOKING_INCREMENT_MINUTES;

    for (let minute = firstStart; minute + reservedMinutes <= periodEnd; minute += BOOKING_INCREMENT_MINUTES) {
      const time = `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
      const start = parisDateTimeToUtc(date, time);
      if (!start || start <= now) continue;

      const blocks = getBookingTimeBlocks(start, durationMinutes);
      if (blocks.some((block) => busyBlocks.has(block.getTime()))) continue;
      starts.push(start);
    }
  }

  return starts;
}
