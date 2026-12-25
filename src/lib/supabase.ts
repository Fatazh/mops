import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { DEFAULT_INVITATION, DEFAULT_WISHES } from './fallback';
import type {
  InvitationRecord,
  InvitationViewModel,
  StoryMilestone,
  WeddingEvent,
  WishRecord,
} from './types';

export type RuntimeEnv = Record<string, string | undefined>;

const DEFAULT_BUCKET = 'wedding-photos';

export function extractRuntimeEnv(locals: unknown): RuntimeEnv | undefined {
  if (!locals || typeof locals !== 'object') return undefined;
  const runtime = (locals as { runtime?: { env?: unknown } }).runtime;
  if (!runtime?.env || typeof runtime.env !== 'object') return undefined;
  return runtime.env as RuntimeEnv;
}

function readEnv(key: string, runtimeEnv?: RuntimeEnv): string | undefined {
  const fromRuntime = runtimeEnv?.[key];
  if (typeof fromRuntime === 'string' && fromRuntime) {
    return fromRuntime;
  }
  const nodeEnv = (globalThis as { process?: { env?: RuntimeEnv } }).process?.env;
  if (nodeEnv?.[key]) {
    return nodeEnv[key];
  }
  const metaEnv = import.meta.env as RuntimeEnv;
  return metaEnv?.[key];
}

export function getSupabaseUrl(runtimeEnv?: RuntimeEnv): string {
  const raw =
    readEnv('SUPABASE_URL', runtimeEnv) || readEnv('PUBLIC_SUPABASE_URL', runtimeEnv) || '';
  return raw.trim().replace(/\/+$/, '');
}

export function getSupabaseKey(runtimeEnv?: RuntimeEnv): string {
  const raw =
    readEnv('SUPABASE_KEY', runtimeEnv) ||
    readEnv('PUBLIC_SUPABASE_ANON_KEY', runtimeEnv) ||
    readEnv('PUBLIC_SUPABASE_PUBLISHABLE_KEY', runtimeEnv) ||
    readEnv('SUPABASE_ANON_KEY', runtimeEnv) ||
    '';
  return raw.trim();
}

export function getStorageBucket(runtimeEnv?: RuntimeEnv): string {
  return (readEnv('SUPABASE_STORAGE_BUCKET', runtimeEnv) || DEFAULT_BUCKET).trim();
}

export function getSiteUrl(fallbackOrigin?: string, runtimeEnv?: RuntimeEnv): string {
  const configured =
    readEnv('PUBLIC_SITE_URL', runtimeEnv) || fallbackOrigin || 'https://www.mop.my.id';
  return configured.replace(/\/+$/, '');
}

export function getDefaultSlug(runtimeEnv?: RuntimeEnv): string {
  return (readEnv('PUBLIC_DEFAULT_SLUG', runtimeEnv) || 'putri_majid').trim();
}

export function createSupabaseClient(runtimeEnv?: RuntimeEnv): SupabaseClient | null {
  const url = getSupabaseUrl(runtimeEnv);
  const key = getSupabaseKey(runtimeEnv);
  if (!url || !key) return null;

  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

/**
 * Mengubah nilai kolom foto atau lagu menjadi URL siap pakai:
 * - Kosong -> fallback lokal
 * - URL penuh https://... atau path absolut /images/... -> dipakai langsung
 * - Nama file/path relatif (mis. hero-pendopo.jpg) -> URL publik Supabase Storage
 */
export function resolvePhotoUrl(
  rawValue: string | undefined,
  fallbackPath: string,
  runtimeEnv?: RuntimeEnv,
): string {
  const value = (rawValue || '').trim();
  if (!value) return fallbackPath;
  if (/^https?:\/\//i.test(value) || value.startsWith('/')) {
    return value;
  }
  const base = getSupabaseUrl(runtimeEnv);
  if (!base) return fallbackPath;
  const bucket = encodeURIComponent(getStorageBucket(runtimeEnv));
  const encodedPath = value
    .replace(/^\/+/, '')
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  return `${base}/storage/v1/object/public/${bucket}/${encodedPath}`;
}

function normalizeEvents(raw: unknown): WeddingEvent[] {
  if (!Array.isArray(raw)) return DEFAULT_INVITATION.events;
  const cleaned = raw
    .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    .map((item, idx) => ({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `event-${idx + 1}`,
      tag: typeof item.tag === 'string' ? item.tag : 'Acara',
      title: typeof item.title === 'string' ? item.title : 'Rangkaian Acara',
      date: typeof item.date === 'string' ? item.date : '',
      time: typeof item.time === 'string' ? item.time : '',
      venue: typeof item.venue === 'string' ? item.venue : '',
      address: typeof item.address === 'string' ? item.address : '',
      startUtc: typeof item.startUtc === 'string' ? item.startUtc : '',
      endUtc: typeof item.endUtc === 'string' ? item.endUtc : '',
      mapsUrl: sanitizeHttpUrl(typeof item.mapsUrl === 'string' ? item.mapsUrl : ''),
      photo: typeof item.photo === 'string' ? item.photo : '',
    }));
  return cleaned;
}

function normalizeStory(raw: unknown): StoryMilestone[] {
  if (!Array.isArray(raw)) return DEFAULT_INVITATION.story;
  const cleaned = raw
    .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    .map((item) => ({
      year: typeof item.year === 'string' ? item.year : '',
      title: typeof item.title === 'string' ? item.title : '',
      text: typeof item.text === 'string' ? item.text : '',
    }))
    .filter((item) => item.title || item.text);
  return cleaned;
}

export function sanitizeHttpUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '#';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '#';
  }
  return '#';
}

function mapInvitationRow(row: Record<string, unknown>): InvitationRecord {
  return {
    id: String(row.id || ''),
    slug: String(row.slug || ''),
    couple_short: String(row.couple_short || 'Putri & Majid'),
    wedding_date: String(row.wedding_date || DEFAULT_INVITATION.wedding_date),
    date_label_long: String(row.date_label_long || ''),
    date_label_short: String(row.date_label_short || ''),
    opening_quote: String(row.opening_quote || ''),
    opening_cite: String(row.opening_cite || ''),
    hero_photo: String(row.hero_photo || ''),
    couple_photo: String(row.couple_photo || ''),
    detail_photo: String(row.detail_photo || ''),
    song: String(row.song || ''),
    gallery: Array.isArray(row.gallery) ? row.gallery.filter((item) => typeof item === 'string' && item) : [],
    bride_name: String(row.bride_name || ''),
    bride_parents: String(row.bride_parents || ''),
    groom_name: String(row.groom_name || ''),
    groom_parents: String(row.groom_parents || ''),
    events: normalizeEvents(row.events),
    story: normalizeStory(row.story),
    is_published: Boolean(row.is_published),
  };
}

function toAbsoluteUrl(url: string, origin: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  return `${origin.replace(/\/+$/, '')}${url.startsWith('/') ? '' : '/'}${url}`;
}

function buildViewModel(
  record: InvitationRecord,
  origin: string,
  isDemoFallback: boolean,
  runtimeEnv?: RuntimeEnv,
): InvitationViewModel {
  const heroPhotoUrl = resolvePhotoUrl(record.hero_photo, '/images/hero-pendopo.webp', runtimeEnv);
  const couplePhotoUrl = resolvePhotoUrl(
    record.couple_photo,
    '/images/couple-portrait.webp',
    runtimeEnv,
  );
  const detailPhotoUrl = resolvePhotoUrl(
    record.detail_photo,
    '/images/detail-melati.webp',
    runtimeEnv,
  );

  const heroOgUrl = toAbsoluteUrl(
    record.hero_photo ? heroPhotoUrl : record.couple_photo ? couplePhotoUrl : '/images/og-cover.jpg',
    origin,
  );

  return {
    record: {
      ...record,
      events: record.events.map((ev) => ({ ...ev, photo: resolvePhotoUrl(ev.photo, '', runtimeEnv) })),
    },
    heroPhotoUrl,
    heroOgUrl,
    couplePhotoUrl,
    detailPhotoUrl,
    galleryUrls: (record.gallery ?? []).map((item) => resolvePhotoUrl(item, '', runtimeEnv)).filter(Boolean),
    songUrl: resolvePhotoUrl(record.song, '', runtimeEnv),
    isDemoFallback,
  };
}

function isDefaultSlug(slug: string, runtimeEnv?: RuntimeEnv): boolean {
  return slug === DEFAULT_INVITATION.slug || slug === getDefaultSlug(runtimeEnv).toLowerCase();
}

export async function getInvitationBySlug(
  rawSlug: string,
  origin: string,
  runtimeEnv?: RuntimeEnv,
): Promise<InvitationViewModel | null> {
  const slug = rawSlug.trim().toLowerCase();
  if (!/^[a-z0-9_-]{2,80}$/.test(slug)) {
    return null;
  }

  const supabase = createSupabaseClient(runtimeEnv);
  if (!supabase) {
    return isDefaultSlug(slug, runtimeEnv)
      ? buildViewModel(DEFAULT_INVITATION, origin, true, runtimeEnv)
      : null;
  }

  try {
    const { data, error } = await supabase
      .from('invitations')
      .select('*')
      .eq('slug', slug)
      .eq('is_published', true)
      .maybeSingle();

    if (error) {
      return isDefaultSlug(slug, runtimeEnv)
        ? buildViewModel(DEFAULT_INVITATION, origin, true, runtimeEnv)
        : null;
    }

    if (!data) {
      return null;
    }

    return buildViewModel(
      mapInvitationRow(data as Record<string, unknown>),
      origin,
      false,
      runtimeEnv,
    );
  } catch {
    return isDefaultSlug(slug, runtimeEnv)
      ? buildViewModel(DEFAULT_INVITATION, origin, true, runtimeEnv)
      : null;
  }
}

export async function getWishesByInvitationId(
  invitationId: string,
  isDemoFallback: boolean,
  runtimeEnv?: RuntimeEnv,
): Promise<WishRecord[]> {
  if (isDemoFallback || invitationId === DEFAULT_INVITATION.id) {
    return DEFAULT_WISHES;
  }

  const supabase = createSupabaseClient(runtimeEnv);
  if (!supabase) return [];

  try {
    const { data, error } = await supabase
      .from('wishes')
      .select('id, invitation, sender_name, message, created_at')
      .eq('invitation', invitationId)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error || !Array.isArray(data)) {
      return [];
    }

    return data.map((item) => ({
      id: String(item.id || ''),
      invitation: String(item.invitation || invitationId),
      sender_name: String(item.sender_name || ''),
      message: String(item.message || ''),
      created: String(item.created_at || new Date().toISOString()),
    }));
  } catch {
    return [];
  }
}

/**
 * Decode dan rapikan nama tamu dari:
 * - Path: /putri_majid/to=al  -> "Al"
 * - Path: /putri_majid/to=Budi+Santoso -> "Budi Santoso"
 * - Query: /putri_majid?to=Budi+Santoso -> "Budi Santoso"
 * - Fallback: /putri_majid/pak_haji_ahmad -> "Pak Haji Ahmad"
 */
export function normalizeGuestName(raw: string | null | undefined): string {
  if (!raw) return '';

  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw.replace(/\+/g, ' '));
  } catch {
    decoded = raw.replace(/\+/g, ' ');
  }

  decoded = decoded.replace(/^to=/i, '').replace(/^(kepada|for)=/i, '');
  decoded = decoded
    .replace(/[\u0000-\u001f\u007f<>]/g, ' ')
    .replace(/[_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!decoded) return '';

  const sliced = decoded.slice(0, 80).trim();
  if (sliced === sliced.toLowerCase()) {
    const withSpaces = sliced.replace(/-+/g, ' ');
    return withSpaces
      .split(' ')
      .filter(Boolean)
      .map((part) => {
        if (part === '&' || part === 'dan') return part;
        return part.charAt(0).toUpperCase() + part.slice(1);
      })
      .join(' ');
  }

  return sliced;
}

export function parseGuestFromRequest(params: {
  guestParam?: string | undefined;
  searchParams: URLSearchParams;
}): string {
  const fromQuery =
    params.searchParams.get('to') ||
    params.searchParams.get('guest') ||
    params.searchParams.get('kepada');

  if (fromQuery) {
    return normalizeGuestName(fromQuery);
  }

  const rawPath = (params.guestParam || '').trim();
  if (!rawPath) return '';

  const segments = rawPath.split('/').filter(Boolean);
  for (const seg of segments) {
    if (/^to=/i.test(seg)) {
      return normalizeGuestName(seg.slice(3));
    }
  }

  if (segments.length >= 2 && /^to$/i.test(segments[0])) {
    return normalizeGuestName(segments.slice(1).join(' '));
  }

  return normalizeGuestName(segments[0]);
}

export function formatRelativeDateId(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}
