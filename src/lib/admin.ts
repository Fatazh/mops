// shortcut: semua jam dianggap WIB (UTC+7), tambah pilihan zona bila ada acara di luar WIB
const WIB_MS = 7 * 60 * 60 * 1000;

/** ISO atau cap waktu .ics (20270814T010000Z) -> nilai input datetime-local dalam WIB. */
export function toWibInput(raw: string): string {
  const iso = raw.replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/, '$1-$2-$3T$4:$5:$6Z');
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? '' : new Date(ms + WIB_MS).toISOString().slice(0, 16);
}

export const wibToIso = (local: string): string => `${local}:00+07:00`;

export const wibToIcs = (local: string): string =>
  new Date(wibToIso(local)).toISOString().replace(/[-:]|\.\d{3}/g, '');

export const longDate = (local: string): string =>
  new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(new Date(wibToIso(local)));

export const shortDate = (local: string): string =>
  `${local.slice(8, 10)}.${local.slice(5, 7)}.${local.slice(2, 4)}`;

export const timeRange = (start: string, end: string): string =>
  `${start.slice(11, 16).replace(':', '.')} – ${end.slice(11, 16).replace(':', '.')} WIB`;

/** Hanya key publik yang boleh sampai ke browser; secret/service_role melewati RLS. */
export function isPublicKey(key: string): boolean {
  if (key.startsWith('sb_publishable_')) return true;
  try {
    const payload = key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(payload)).role === 'anon';
  } catch {
    return false;
  }
}
