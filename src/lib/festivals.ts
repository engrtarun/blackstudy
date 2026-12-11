import { dayKey, offsetDay } from "@/lib/diary-streak";

/**
 * Festival data for `/calendar` and the diary month grid.
 *
 * Hindu dates are checked against Drik Panchang's New Delhi (Smarta) calendar,
 * the same tradition the Government of India holiday feed follows for most
 * pan-India festivals. Where Smarta and ISKCON differ (Rama Navami), the note
 * says so. Regional observances (Lohri, Onam, Pongal) keep their local date.
 * International observances are fixed calendar dates and generated for each
 * covered year.
 *
 * Last source check: 11 December 2026. A 12-minute automation watches the
 * Drik Panchang 2026-2028 pages for drift and opens an audit when a date
 * changes. Everything ships locally: no fetch, no API key, no paid service.
 */

export const FESTIVAL_KINDS = ["hindu", "national", "international"] as const;
export type FestivalKind = (typeof FESTIVAL_KINDS)[number];

export const FESTIVAL_KIND_LABELS: Record<FestivalKind, string> = {
  hindu: "Hindu & Indian",
  national: "National",
  international: "International",
};

export type Festival = {
  /** Stable React/ICS key: date plus a slug of the name. */
  id: string;
  /** Civil date in IST, YYYY-MM-DD. */
  date: string;
  name: string;
  kind: FestivalKind;
  note?: string;
};

export const FESTIVAL_COVERAGE = { from: 2026, to: 2028 } as const;
export const FESTIVAL_TIME_ZONE = "Asia/Kolkata";
export const FESTIVAL_SOURCE =
  "Drik Panchang, New Delhi (Smarta), last checked 11 Dec 2026";

function pad2(value: number) {
  return String(value).padStart(2, "0");
}

function slug(value: string) {
  return value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function festival(date: string, name: string, kind: FestivalKind, note?: string): Festival {
  return { id: `${date}-${slug(name)}`, date, name, kind, ...(note ? { note } : {}) };
}

function hindu(date: string, name: string, note?: string) {
  return festival(date, name, "hindu", note);
}

/* --------------------------------------------------------------------------
 * Hindu, Sikh, Jain and Buddhist festivals — 2026
 * ------------------------------------------------------------------------ */

const HINDU_2026: Festival[] = [
  hindu("2026-01-13", "Lohri", "Punjabi harvest festival"),
  hindu("2026-01-14", "Makar Sankranti / Pongal", "Harvest festival; Pongal in the south"),
  hindu("2026-01-23", "Vasant Panchami", "Saraswati Puja"),
  hindu("2026-01-25", "Ratha Saptami"),
  hindu("2026-02-01", "Guru Ravidas Jayanti", "Magha Purnima"),
  hindu("2026-02-12", "Maharishi Dayanand Saraswati Jayanti"),
  hindu("2026-02-15", "Maha Shivaratri"),
  hindu("2026-03-03", "Holika Dahan"),
  hindu("2026-03-04", "Holi", "Festival of colours"),
  hindu("2026-03-19", "Chaitra Navratri begins / Gudi Padwa / Ugadi", "New year in Maharashtra and Karnataka"),
  hindu("2026-03-24", "Yamuna Chhath"),
  hindu("2026-03-26", "Rama Navami", "Smarta date; ISKCON observes 27 March"),
  hindu("2026-03-31", "Mahavir Jayanti", "Jain festival"),
  hindu("2026-04-02", "Hanuman Jayanti"),
  hindu("2026-04-14", "Vaisakhi / Vishu / Mesadi", "Punjabi, Malayali and Tamil new year"),
  hindu("2026-04-19", "Akshaya Tritiya"),
  hindu("2026-05-01", "Buddha Purnima", "Buddhist festival"),
  hindu("2026-05-25", "Ganga Dussehra"),
  hindu("2026-07-16", "Rath Yatra", "Puri Jagannath yatra"),
  hindu("2026-07-29", "Guru Purnima"),
  hindu("2026-08-17", "Nag Panchami"),
  hindu("2026-08-26", "Onam", "Kerala harvest festival"),
  hindu("2026-08-28", "Raksha Bandhan"),
  hindu("2026-09-04", "Krishna Janmashtami", "Krishna's birth"),
  hindu("2026-09-14", "Ganesh Chaturthi"),
  hindu("2026-09-25", "Anant Chaturdashi"),
  hindu("2026-10-11", "Sharad Navratri begins", "Nine nights of Durga"),
  hindu("2026-10-17", "Durga Puja begins", "Shashthi"),
  hindu("2026-10-19", "Durga Ashtami / Maha Navami"),
  hindu("2026-10-20", "Dussehra", "Vijayadashami"),
  hindu("2026-10-26", "Maharishi Valmiki Jayanti", "Ashwina Purnima"),
  hindu("2026-10-29", "Karwa Chauth"),
  hindu("2026-11-06", "Dhanteras"),
  hindu("2026-11-08", "Narak Chaturdashi"),
  hindu("2026-11-08", "Diwali", "Festival of lights; Lakshmi Puja"),
  hindu("2026-11-10", "Govardhan Puja"),
  hindu("2026-11-11", "Bhai Dooj"),
  hindu("2026-11-15", "Chhath Puja", "Bihar and eastern India"),
  hindu("2026-11-21", "Tulasi Vivah"),
  hindu("2026-11-24", "Guru Nanak Jayanti / Kartika Purnima", "Sikh festival"),
  hindu("2026-12-14", "Vivah Panchami"),
  hindu("2026-12-20", "Gita Jayanti"),
  hindu("2026-12-23", "Dattatreya Jayanti"),
];

/* --------------------------------------------------------------------------
 * Hindu, Sikh, Jain and Buddhist festivals — 2027
 * ------------------------------------------------------------------------ */

const HINDU_2027: Festival[] = [
  hindu("2027-01-13", "Lohri", "Punjabi harvest festival"),
  hindu("2027-01-15", "Makar Sankranti / Pongal", "Harvest festival; Pongal in the south"),
  hindu("2027-01-15", "Guru Gobind Singh Jayanti", "Sikh festival"),
  hindu("2027-02-11", "Vasant Panchami", "Saraswati Puja"),
  hindu("2027-02-13", "Ratha Saptami"),
  hindu("2027-02-20", "Guru Ravidas Jayanti", "Magha Purnima"),
  hindu("2027-03-02", "Maharishi Dayanand Saraswati Jayanti"),
  hindu("2027-03-06", "Maha Shivaratri"),
  hindu("2027-03-21", "Holika Dahan"),
  hindu("2027-03-22", "Holi", "Festival of colours"),
  hindu("2027-04-07", "Chaitra Navratri begins / Gudi Padwa / Ugadi", "New year in Maharashtra and Karnataka"),
  hindu("2027-04-12", "Yamuna Chhath"),
  hindu("2027-04-14", "Vaisakhi / Vishu / Mesadi", "Punjabi, Malayali and Tamil new year"),
  hindu("2027-04-15", "Rama Navami"),
  hindu("2027-04-19", "Mahavir Jayanti", "Jain festival"),
  hindu("2027-04-20", "Hanuman Jayanti"),
  hindu("2027-05-09", "Akshaya Tritiya"),
  hindu("2027-05-20", "Buddha Purnima", "Buddhist festival"),
  hindu("2027-06-13", "Ganga Dussehra"),
  hindu("2027-07-05", "Rath Yatra", "Puri Jagannath yatra"),
  hindu("2027-07-18", "Guru Purnima"),
  hindu("2027-08-06", "Nag Panchami"),
  hindu("2027-08-17", "Raksha Bandhan"),
  hindu("2027-08-25", "Krishna Janmashtami", "Krishna's birth"),
  hindu("2027-09-04", "Ganesh Chaturthi"),
  hindu("2027-09-12", "Onam", "Kerala harvest festival"),
  hindu("2027-09-14", "Anant Chaturdashi"),
  hindu("2027-09-30", "Sharad Navratri begins", "Nine nights of Durga"),
  hindu("2027-10-05", "Durga Puja begins", "Shashthi"),
  hindu("2027-10-07", "Durga Ashtami"),
  hindu("2027-10-08", "Maha Navami"),
  hindu("2027-10-09", "Dussehra", "Vijayadashami"),
  hindu("2027-10-15", "Maharishi Valmiki Jayanti", "Ashwina Purnima"),
  hindu("2027-10-18", "Karwa Chauth"),
  hindu("2027-10-27", "Dhanteras"),
  hindu("2027-10-28", "Narak Chaturdashi"),
  hindu("2027-10-29", "Diwali", "Festival of lights; Lakshmi Puja"),
  hindu("2027-10-30", "Govardhan Puja"),
  hindu("2027-10-31", "Bhai Dooj"),
  hindu("2027-11-04", "Chhath Puja", "Bihar and eastern India"),
  hindu("2027-11-11", "Tulasi Vivah"),
  hindu("2027-11-14", "Guru Nanak Jayanti / Kartika Purnima", "Sikh festival"),
  hindu("2027-11-24", "Guru Tegh Bahadur's Martyrdom Day", "Sikh observance"),
  hindu("2027-12-03", "Vivah Panchami"),
  hindu("2027-12-09", "Gita Jayanti"),
  hindu("2027-12-13", "Dattatreya Jayanti"),
];

/* --------------------------------------------------------------------------
 * Hindu, Sikh, Jain and Buddhist festivals — 2028
 * ------------------------------------------------------------------------ */

const HINDU_2028: Festival[] = [
  hindu("2028-01-13", "Lohri", "Punjabi harvest festival"),
  hindu("2028-01-15", "Makar Sankranti / Pongal", "Harvest festival; Pongal in the south"),
  hindu("2028-01-31", "Vasant Panchami", "Saraswati Puja"),
  hindu("2028-02-03", "Ratha Saptami"),
  hindu("2028-02-23", "Maha Shivaratri"),
  hindu("2028-03-10", "Holika Dahan"),
  hindu("2028-03-11", "Holi", "Festival of colours"),
  hindu("2028-03-27", "Chaitra Navratri begins / Gudi Padwa / Ugadi", "New year in Maharashtra and Karnataka"),
  hindu("2028-04-01", "Yamuna Chhath"),
  hindu("2028-04-03", "Rama Navami", "Smarta date; ISKCON observes 4 April"),
  hindu("2028-04-07", "Mahavir Jayanti", "Jain festival"),
  hindu("2028-04-09", "Hanuman Jayanti"),
  hindu("2028-04-14", "Vaisakhi / Vishu / Mesadi", "Punjabi, Malayali and Tamil new year"),
  hindu("2028-04-27", "Akshaya Tritiya"),
  hindu("2028-05-08", "Buddha Purnima", "Buddhist festival"),
  hindu("2028-06-02", "Ganga Dussehra"),
  hindu("2028-06-24", "Rath Yatra", "Puri Jagannath yatra"),
  hindu("2028-07-06", "Guru Purnima"),
  hindu("2028-07-26", "Nag Panchami"),
  hindu("2028-08-05", "Raksha Bandhan"),
  hindu("2028-08-13", "Krishna Janmashtami", "Krishna's birth"),
  hindu("2028-08-23", "Ganesh Chaturthi"),
  hindu("2028-09-01", "Onam", "Kerala harvest festival"),
  hindu("2028-09-02", "Anant Chaturdashi"),
  hindu("2028-09-19", "Sharad Navratri begins", "Nine nights of Durga"),
  hindu("2028-09-24", "Durga Puja begins", "Shashthi"),
  hindu("2028-09-26", "Durga Ashtami / Maha Navami"),
  hindu("2028-09-27", "Dussehra", "Vijayadashami"),
  hindu("2028-10-03", "Maharishi Valmiki Jayanti", "Ashwina Purnima"),
  hindu("2028-10-07", "Karwa Chauth"),
  hindu("2028-10-15", "Dhanteras"),
  hindu("2028-10-17", "Narak Chaturdashi"),
  hindu("2028-10-17", "Diwali", "Festival of lights; Lakshmi Puja"),
  hindu("2028-10-18", "Govardhan Puja"),
  hindu("2028-10-19", "Bhai Dooj"),
  hindu("2028-10-23", "Chhath Puja", "Bihar and eastern India"),
  hindu("2028-10-29", "Tulasi Vivah"),
  hindu("2028-11-02", "Guru Nanak Jayanti / Kartika Purnima", "Sikh festival"),
  hindu("2028-11-21", "Vivah Panchami"),
  hindu("2028-11-24", "Guru Tegh Bahadur's Martyrdom Day", "Sikh observance"),
  hindu("2028-11-27", "Gita Jayanti"),
  hindu("2028-12-01", "Dattatreya Jayanti"),
];

/* --------------------------------------------------------------------------
 * Indian national days — the same six dates every year
 * ------------------------------------------------------------------------ */

const NATIONAL_FIXED: readonly (readonly [number, number, string, string?])[] = [
  [1, 26, "Republic Day", "Gazetted holiday"],
  [4, 14, "Ambedkar Jayanti", "Gazetted holiday"],
  [8, 15, "Independence Day", "Gazetted holiday"],
  [9, 5, "Teachers' Day"],
  [10, 2, "Gandhi Jayanti", "Gazetted holiday"],
  [11, 14, "Children's Day"],
];

/* --------------------------------------------------------------------------
 * International observances — fixed calendar dates
 * ------------------------------------------------------------------------ */

const INTERNATIONAL_FIXED: readonly (readonly [number, number, string, string?])[] = [
  [1, 1, "New Year's Day", "Global holiday"],
  [2, 14, "Valentine's Day"],
  [3, 8, "International Women's Day"],
  [3, 20, "International Day of Happiness"],
  [3, 21, "World Poetry Day", "UNESCO observance"],
  [3, 22, "World Water Day"],
  [4, 7, "World Health Day"],
  [4, 22, "Earth Day"],
  [5, 1, "International Labour Day"],
  [5, 3, "World Press Freedom Day"],
  [6, 5, "World Environment Day"],
  [6, 8, "World Oceans Day"],
  [6, 21, "International Yoga Day", "Adopted by the UN in 2014"],
  [7, 11, "World Population Day"],
  [8, 12, "International Youth Day"],
  [9, 8, "International Literacy Day"],
  [9, 21, "International Day of Peace"],
  [10, 1, "International Day of Older Persons"],
  [10, 16, "World Food Day"],
  [10, 24, "United Nations Day"],
  [12, 1, "World AIDS Day"],
  [12, 10, "Human Rights Day"],
  [12, 25, "Christmas", "Global holiday"],
  [12, 31, "New Year's Eve"],
];

const COVERED_YEARS = Array.from(
  { length: FESTIVAL_COVERAGE.to - FESTIVAL_COVERAGE.from + 1 },
  (_, index) => FESTIVAL_COVERAGE.from + index,
);

function fixedFestivals(year: number): Festival[] {
  const national = NATIONAL_FIXED.map(([month, day, name, note]) =>
    festival(`${year}-${pad2(month)}-${pad2(day)}`, name, "national", note),
  );
  const international = INTERNATIONAL_FIXED.map(([month, day, name, note]) =>
    festival(`${year}-${pad2(month)}-${pad2(day)}`, name, "international", note),
  );
  return [...national, ...international];
}

const KIND_ORDER: Record<FestivalKind, number> = { hindu: 0, national: 1, international: 2 };

export const ALL_FESTIVALS: Festival[] = [
  ...HINDU_2026,
  ...HINDU_2027,
  ...HINDU_2028,
  ...COVERED_YEARS.flatMap(fixedFestivals),
].sort(
  (a, b) =>
    a.date.localeCompare(b.date) ||
    KIND_ORDER[a.kind] - KIND_ORDER[b.kind] ||
    a.name.localeCompare(b.name),
);

const BY_DATE = new Map<string, Festival[]>();
for (const item of ALL_FESTIVALS) {
  const bucket = BY_DATE.get(item.date) ?? [];
  bucket.push(item);
  BY_DATE.set(item.date, bucket);
}

/** Accepts YYYY-MM-DD, an ISO timestamp, or a Date; returns IST festivals. */
export function festivalsOn(date: Date | string): Festival[] {
  const key = typeof date === "string" ? date.slice(0, 10) : dayKey(date);
  return BY_DATE.get(key) ?? [];
}

export function festivalsInMonth(year: number, month: number): Festival[] {
  const prefix = `${year}-${pad2(month)}-`;
  return ALL_FESTIVALS.filter((item) => item.date.startsWith(prefix));
}

/** Festivals on or after `fromDate`, earliest first. */
export function upcomingFestivals(fromDate: Date | string, limit = 5): Festival[] {
  const key = typeof fromDate === "string" ? fromDate.slice(0, 10) : dayKey(fromDate);
  return ALL_FESTIVALS.filter((item) => item.date >= key).slice(0, limit);
}

export function festivalKindLabel(kind: FestivalKind): string {
  return FESTIVAL_KIND_LABELS[kind];
}

export function isCoveredYear(year: number): boolean {
  return year >= FESTIVAL_COVERAGE.from && year <= FESTIVAL_COVERAGE.to;
}

/* --------------------------------------------------------------------------
 * Month grid
 * ------------------------------------------------------------------------ */

export const CALENDAR_WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export type CalendarMonthDay = {
  date: string;
  dayOfMonth: number;
  inMonth: boolean;
  isToday: boolean;
  festivals: Festival[];
};

export type CalendarMonth = {
  year: number;
  month: number;
  monthLabel: string;
  weekdayLabels: string[];
  days: CalendarMonthDay[];
  festivals: Festival[];
  prevQuery: string;
  nextQuery: string;
  covered: boolean;
};

function daysInMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function shiftMonth(year: number, month: number, delta: number) {
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}`;
}

/** Accepts `YYYY-MM`; anything else becomes the IST month of `now`. */
export function parseFestivalMonthParam(
  raw: string | undefined | null,
  now = new Date(),
): { year: number; month: number } {
  const match = typeof raw === "string" ? /^(\d{4})-(\d{2})$/.exec(raw.trim()) : null;
  if (!match) {
    const today = dayKey(now);
    return { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) };
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (year < 2000 || year > 2100 || month < 1 || month > 12) {
    return parseFestivalMonthParam(undefined, now);
  }
  return { year, month };
}

export function buildFestivalMonth(year: number, month: number, now = new Date()): CalendarMonth {
  const firstKey = `${year}-${pad2(month)}-01`;
  const leading = new Date(`${firstKey}T12:00:00Z`).getUTCDay(); // 0 = Sunday
  const total = daysInMonth(year, month);
  const today = dayKey(now);
  const monthFestivals = festivalsInMonth(year, month);

  const days: CalendarMonthDay[] = [];
  const totalCells = Math.ceil((leading + total) / 7) * 7;
  for (let cell = 0; cell < totalCells; cell += 1) {
    const date = offsetDay(firstKey, cell - leading);
    const inMonth = cell >= leading && cell < leading + total;
    days.push({
      date,
      dayOfMonth: Number(date.slice(8, 10)),
      inMonth,
      isToday: date === today,
      festivals: inMonth ? festivalsOn(date) : [],
    });
  }

  return {
    year,
    month,
    monthLabel: new Intl.DateTimeFormat("en-IN", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(`${firstKey}T12:00:00Z`)),
    weekdayLabels: CALENDAR_WEEKDAY_LABELS,
    days,
    festivals: monthFestivals,
    prevQuery: shiftMonth(year, month, -1),
    nextQuery: shiftMonth(year, month, 1),
    covered: isCoveredYear(year),
  };
}
