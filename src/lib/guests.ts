export interface Guest {
  name: string;
  phone: string;
  opened: boolean;
}

export const DEFAULT_TEMPLATE = `Assalamu'alaikum Warahmatullahi Wabarakatuh.\n\nDengan penuh rasa syukur, kami mengundang Bapak/Ibu/Saudara/i {nama} untuk turut memberikan doa restu pada pernikahan {mempelai}.\n\nHari/Tanggal: {tanggal}\nTautan Undangan:\n{link}\n\nMerupakan kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan meluangkan waktu atau menitipkan untaian doa melalui tautan tersebut.\n\nWassalamu'alaikum Warahmatullahi Wabarakatuh.`;

/** Isi {nama}, {link}, dst. sekali jalan, jadi isi nama tidak ikut ditafsirkan. */
export const renderMessage = (template: string, values: Record<string, string>): string =>
  template.replace(/\{(\w+)\}/g, (whole, key) => values[key] ?? whole);

export function guestUrl(base: string, name: string): string {
  const token = encodeURIComponent(name)
    .replace(/%20/g, '+')
    // WhatsApp membuang tanda baca di ujung tautan, misalnya "S.Pd."
    .replace(/[.!'()*~]+$/, (end) => end.replace(/./g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`));
  // Astro menjawab 404 untuk sebagian campuran kode %XX di path (mis. "Siti, S.Pd."); query selalu aman
  return token.includes('%') ? `${base}?to=${token}` : `${base}/to=${token}`;
}

/** Nomor dari Excel -> format wa.me (628...). Kosong bila tidak valid. */
export function normalizePhone(raw: unknown): string {
  const text = String(raw ?? '').trim();
  let digits = text.replace(/\D/g, '');
  const international = text.startsWith('+') || digits.startsWith('00');
  digits = digits.replace(/^00/, '');
  if (!international) digits = digits.replace(/^0/, '62').replace(/^8/, '628'); // Excel membuang nol di depan
  digits = digits.replace(/^620/, '62');
  if (/^628\d{8,11}$/.test(digits)) return digits;
  return international && !digits.startsWith('62') && /^[1-9]\d{7,14}$/.test(digits) ? digits : '';
}

/** Baris Excel -> daftar tamu. Null bila judul kolom nama dan nomor tidak ditemukan. */
export function parseGuests(
  rows: unknown[][],
  previous: Guest[] = [],
): { guests: Guest[]; problems: string[] } | null {
  const find = (row: unknown[], pattern: RegExp, skip = -1) =>
    row.findIndex((cell, i) => i !== skip && pattern.test(String(cell ?? '')));

  let nameCol = -1;
  let phoneCol = -1;
  const header = rows.findIndex((row) => {
    nameCol = find(row, /\bnama\b/i);
    if (nameCol < 0) return false;
    phoneCol = find(row, /\b(wa|hp)\b|whats?app|telp|telepon|phone/i, nameCol);
    // "Nomor" saja bisa berarti nomor urut, jadi dipakai terakhir
    if (phoneCol < 0) phoneCol = find(row, /\bnomor\b/i, nameCol);
    return phoneCol >= 0;
  });
  if (header < 0) return null;

  const opened = new Set(previous.filter((g) => g.opened).map((g) => g.phone));
  const seen = new Map<string, string>();
  const guests: Guest[] = [];
  const problems: string[] = [];
  for (const row of rows.slice(header + 1)) {
    const name = String(row[nameCol] ?? '').replace(/\s+/g, ' ').trim();
    const rawPhone = String(row[phoneCol] ?? '').trim();
    if (!name && !rawPhone) continue;
    const phone = normalizePhone(rawPhone);
    if (!name) problems.push(`${rawPhone}: nama kosong`);
    else if (!phone) problems.push(`${name}: nomor ${rawPhone ? `"${rawPhone}" tidak valid` : 'kosong'}`);
    else if (seen.has(phone)) problems.push(`${name}: nomor sama dengan ${seen.get(phone)}`);
    else {
      seen.set(phone, name);
      guests.push({ name, phone, opened: opened.has(phone) });
    }
  }
  return { guests, problems };
}
