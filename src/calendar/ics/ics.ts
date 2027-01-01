export type IcsTime = { start: Date; end: Date } | { day: string };

export type IcsEvent = {
  uid: string;
  summary: string;
  description?: string;
  location?: string;
  time: IcsTime;
};

const LINE_LIMIT = 75;

function escapeText(text: string): string {
  return text.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");
}

function foldLine(line: string): string {
  let folded = "";
  let size = 0;

  for (const character of line) {
    const bytes = Buffer.byteLength(character);

    if (size + bytes > LINE_LIMIT) {
      folded += "\r\n ";
      size = 1;
    }

    folded += character;
    size += bytes;
  }

  return folded;
}

function formatDateTime(date: Date): string {
  return date.toISOString().replace(/[-:]|\.\d{3}/g, "");
}

function formatDay(date: Date): string {
  return date.toISOString().slice(0, 10).replaceAll("-", "");
}

function timeLines(time: IcsTime): string[] {
  if ("start" in time) {
    return [`DTSTART:${formatDateTime(time.start)}`, `DTEND:${formatDateTime(time.end)}`];
  }

  const nextDay = new Date(time.day);
  nextDay.setUTCDate(nextDay.getUTCDate() + 1);

  return [
    `DTSTART;VALUE=DATE:${formatDay(new Date(time.day))}`,
    `DTEND;VALUE=DATE:${formatDay(nextDay)}`,
  ];
}

function eventLines(event: IcsEvent, generatedAt: Date): string[] {
  const lines = [
    "BEGIN:VEVENT",
    `UID:${event.uid}`,
    `DTSTAMP:${formatDateTime(generatedAt)}`,
    ...timeLines(event.time),
    `SUMMARY:${escapeText(event.summary)}`,
  ];

  if (event.location) lines.push(`LOCATION:${escapeText(event.location)}`);
  if (event.description) lines.push(`DESCRIPTION:${escapeText(event.description)}`);

  lines.push("END:VEVENT");

  return lines;
}

export function toIcs(events: IcsEvent[], generatedAt: Date): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//gameday//gameday//FR",
    ...events.flatMap((event) => eventLines(event, generatedAt)),
    "END:VCALENDAR",
  ];

  return lines.map((line) => `${foldLine(line)}\r\n`).join("");
}
