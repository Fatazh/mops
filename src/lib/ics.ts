import type { WeddingEvent } from './types';

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function formatUtcStamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}` +
    `${pad(date.getUTCMonth() + 1)}` +
    `${pad(date.getUTCDate())}T` +
    `${pad(date.getUTCHours())}` +
    `${pad(date.getUTCMinutes())}` +
    `${pad(date.getUTCSeconds())}Z`
  );
}

export function buildEventIcs(event: WeddingEvent, coupleShort: string): string {
  const uid = `${event.id}-${coupleShort.toLowerCase().replace(/[^a-z0-9]+/g, '-')}@mop.my.id`;
  const summary = escapeIcsText(`${event.title} — ${coupleShort}`);
  const location = escapeIcsText([event.venue, event.address].filter(Boolean).join(', '));
  const description = escapeIcsText(
    `Undangan ${event.title} pernikahan ${coupleShort}.\n${event.date} (${event.time})\nLokasi: ${event.venue}\nPeta: ${event.mapsUrl}`,
  );

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MOP Wedding//Lampung-Tegal Invitation//ID',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${formatUtcStamp(new Date())}`,
    `DTSTART:${event.startUtc}`,
    `DTEND:${event.endUtc}`,
    `SUMMARY:${summary}`,
    `LOCATION:${location}`,
    `DESCRIPTION:${description}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return lines.join('\r\n');
}

export function buildEventIcsDataUri(event: WeddingEvent, coupleShort: string): string {
  const ics = buildEventIcs(event, coupleShort);
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`;
}
