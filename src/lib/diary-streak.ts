const DIARY_TIME_ZONE = "Asia/Kolkata";

export function dayKey(value: Date | string) {
  const date = value instanceof Date ? value : new Date(value);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: DIARY_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function offsetDay(key: string, offset: number) {
  const date = new Date(`${key}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function getDiaryStreak(entryDates: string[], now = new Date()) {
  const writtenDays = new Set(entryDates.map(dayKey));
  const today = dayKey(now);
  const todayDone = writtenDays.has(today);
  let currentStreak = 0;
  let cursor = todayDone ? today : offsetDay(today, -1);

  while (writtenDays.has(cursor)) {
    currentStreak += 1;
    cursor = offsetDay(cursor, -1);
  }

  const sortedDays = [...writtenDays].sort();
  let longestStreak = 0;
  let runningStreak = 0;
  let previous = "";
  for (const day of sortedDays) {
    runningStreak = previous && offsetDay(previous, 1) === day ? runningStreak + 1 : 1;
    longestStreak = Math.max(longestStreak, runningStreak);
    previous = day;
  }

  const lastSevenDays = Array.from({ length: 7 }, (_, index) => {
    const date = offsetDay(today, index - 6);
    return {
      date,
      label: new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", weekday: "short" }).format(new Date(`${date}T12:00:00Z`)),
      done: writtenDays.has(date),
      isToday: date === today,
    };
  });

  return { currentStreak, longestStreak, todayDone, lastSevenDays };
}
