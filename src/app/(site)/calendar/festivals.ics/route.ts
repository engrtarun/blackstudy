import { ALL_FESTIVALS, FESTIVAL_KIND_LABELS } from "@/lib/festivals";

export const dynamic = "force-static";

function escapeText(value: string) {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
}

function dateValue(date: string) {
  return date.replaceAll("-", "");
}

/** RFC 5545 folding: keep every physical line under 75 octets. */
function foldLine(line: string) {
  const encoder = new TextEncoder();
  const chunks: string[] = [];
  let current = "";
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > 73) {
      chunks.push(current);
      current = "";
      bytes = 0;
    }
    current += char;
    bytes += size;
  }
  chunks.push(current);
  return chunks.join("\r\n ");
}

/**
 * A single .ics for every curated festival. All-day VEVENTs, IST civil dates,
 * no timezone conversion needed. Works with Google, Apple and Outlook calendars.
 */
export function GET() {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//BlackStudy//Festival calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:BlackStudy festivals",
    "X-WR-CALDESC:Hindu festivals, Indian national days and international observances in IST.",
    "X-WR-TIMEZONE:Asia/Kolkata",
  ];

  for (const item of ALL_FESTIVALS) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${item.id}@blackstudy`,
      "DTSTAMP:20261211T000000Z",
      `DTSTART;VALUE=DATE:${dateValue(item.date)}`,
      `SUMMARY:${escapeText(item.name)}`,
      `CATEGORIES:${escapeText(FESTIVAL_KIND_LABELS[item.kind])}`,
      ...(item.note ? [`DESCRIPTION:${escapeText(item.note)}`] : []),
      "TRANSP:TRANSPARENT",
      "END:VEVENT",
    );
  }

  lines.push("END:VCALENDAR");

  return new Response(`${lines.map(foldLine).join("\r\n")}\r\n`, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="blackstudy-festivals.ics"',
      "Cache-Control": "public, max-age=86400, s-maxage=604800",
    },
  });
}
