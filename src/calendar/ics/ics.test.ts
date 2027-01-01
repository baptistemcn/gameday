import { describe, expect, it } from "vitest";
import { type IcsEvent, toIcs } from "./ics.ts";

const generatedAt = new Date("2027-01-01T10:00:00.000Z");

const event: IcsEvent = {
  uid: "espn-1@gameday",
  summary: "Match",
  time: { start: new Date("2026-09-15T00:15:00Z"), end: new Date("2026-09-15T03:15:00Z") },
};

describe("toIcs", () => {
  it("writes a timed event in UTC with CRLF line endings", () => {
    expect(toIcs([event], generatedAt)).toBe(
      [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//gameday//gameday//FR",
        "BEGIN:VEVENT",
        "UID:espn-1@gameday",
        "DTSTAMP:20270101T100000Z",
        "DTSTART:20260915T001500Z",
        "DTEND:20260915T031500Z",
        "SUMMARY:Match",
        "END:VEVENT",
        "END:VCALENDAR",
        "",
      ].join("\r\n"),
    );
  });

  it("writes an all-day event ending the next day", () => {
    const ics = toIcs([{ ...event, time: { day: "2026-12-31" } }], generatedAt);

    expect(ics).toContain("DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101\r\n");
  });

  it("escapes text values", () => {
    const ics = toIcs([{ ...event, location: "a,b;c\\d", description: "e\nf" }], generatedAt);

    expect(ics).toContain("LOCATION:a\\,b\\;c\\\\d\r\n");
    expect(ics).toContain("DESCRIPTION:e\\nf\r\n");
  });

  it("folds long lines at 75 octets without splitting characters", () => {
    const summary = "é".repeat(100);
    const ics = toIcs([{ ...event, summary }], generatedAt);

    for (const line of ics.split("\r\n")) {
      expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
    }

    expect(ics.replaceAll("\r\n ", "")).toContain(`SUMMARY:${summary}\r\n`);
  });
});
