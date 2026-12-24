import type { APIRoute } from 'astro';
import { DEFAULT_INVITATION } from '../../lib/fallback';
import { createSupabaseClient, extractRuntimeEnv } from '../../lib/supabase';

const MAX_NAME_LEN = 80;
const MAX_MSG_LEN = 500;
const MIN_MSG_LEN = 2;

function sanitizeText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .replace(/\r\n/g, '\n')
    .trim();
}

function containsUnsafeMarkup(value: string): boolean {
  return (
    /<\s*\/?\s*(script|iframe|object|embed|svg|style|img|link|meta)\b/i.test(value) ||
    /javascript:/i.test(value) ||
    /on[a-z]+\s*=/i.test(value)
  );
}

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export const GET: APIRoute = async ({ url, locals }) => {
  const invitationId = sanitizeText(url.searchParams.get('invitation'));
  if (!invitationId || !/^[a-zA-Z0-9_-]{3,64}$/.test(invitationId)) {
    return jsonResponse({ ok: false, error: 'Parameter invitation tidak valid.' }, 400);
  }

  if (invitationId === DEFAULT_INVITATION.id) {
    return jsonResponse({ ok: true, wishes: [] });
  }

  const supabase = createSupabaseClient(extractRuntimeEnv(locals));
  if (!supabase) {
    return jsonResponse({ ok: false, error: 'Konfigurasi Supabase belum tersedia.' }, 503);
  }

  try {
    const { data, error } = await supabase
      .from('wishes')
      .select('id, invitation, sender_name, message, created_at')
      .eq('invitation', invitationId)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      return jsonResponse({ ok: false, error: 'Tidak dapat memuat daftar ucapan.' }, 502);
    }

    return jsonResponse({
      ok: true,
      wishes: (data || []).map((item) => ({
        id: String(item.id || ''),
        invitation: String(item.invitation || invitationId),
        sender_name: String(item.sender_name || ''),
        message: String(item.message || ''),
        created: String(item.created_at || ''),
      })),
    });
  } catch {
    return jsonResponse({ ok: false, error: 'Tidak dapat memuat daftar ucapan.' }, 502);
  }
};

export const POST: APIRoute = async ({ request, locals }) => {
  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return jsonResponse({ ok: false, error: 'Format payload harus berupa objek JSON.' }, 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: 'Payload JSON tidak valid.' }, 400);
  }

  const invitation = sanitizeText(body.invitation);
  const senderName = sanitizeText(body.sender_name);
  const message = sanitizeText(body.message);

  if (!invitation || !/^[a-zA-Z0-9_-]{3,64}$/.test(invitation)) {
    return jsonResponse({ ok: false, error: 'ID undangan tidak valid.' }, 400);
  }
  if (!senderName) {
    return jsonResponse({ ok: false, error: 'Nama pengirim wajib diisi.' }, 400);
  }
  if (senderName.length > MAX_NAME_LEN) {
    return jsonResponse(
      { ok: false, error: `Nama pengirim maksimal ${MAX_NAME_LEN} karakter.` },
      400,
    );
  }
  if (!message || message.length < MIN_MSG_LEN) {
    return jsonResponse({ ok: false, error: 'Ucapan doa wajib diisi.' }, 400);
  }
  if (message.length > MAX_MSG_LEN) {
    return jsonResponse(
      { ok: false, error: `Ucapan maksimal ${MAX_MSG_LEN} karakter.` },
      400,
    );
  }
  if (containsUnsafeMarkup(senderName) || containsUnsafeMarkup(message)) {
    return jsonResponse(
      { ok: false, error: 'Ucapan tidak boleh mengandung tag HTML atau skrip berbahaya.' },
      400,
    );
  }

  // Simpan dalam mode pratinjau lokal bila masih memakai record fallback demo.
  if (invitation === DEFAULT_INVITATION.id) {
    return jsonResponse(
      {
        ok: true,
        demo: true,
        wish: {
          id: `demo_${Date.now()}`,
          invitation,
          sender_name: senderName,
          message,
          created: new Date().toISOString(),
        },
      },
      201,
    );
  }

  const supabase = createSupabaseClient(extractRuntimeEnv(locals));
  if (!supabase) {
    return jsonResponse(
      { ok: false, error: 'Konfigurasi Supabase (SUPABASE_URL / SUPABASE_KEY) belum diatur.' },
      503,
    );
  }

  try {
    const { data, error } = await supabase
      .from('wishes')
      .insert({
        invitation,
        sender_name: senderName,
        message,
      })
      .select('id, invitation, sender_name, message, created_at')
      .single();

    if (error || !data) {
      if (error?.code === '23503' || error?.code === '22P02') {
        return jsonResponse({ ok: false, error: 'Data undangan tidak ditemukan.' }, 404);
      }
      if (error?.code === '42501') {
        return jsonResponse(
          { ok: false, error: 'Akses ditolak oleh kebijakan RLS Supabase.' },
          403,
        );
      }
      return jsonResponse(
        { ok: false, error: 'Gagal menyimpan ucapan ke Supabase.' },
        502,
      );
    }

    return jsonResponse(
      {
        ok: true,
        wish: {
          id: String(data.id || ''),
          invitation: String(data.invitation || invitation),
          sender_name: String(data.sender_name || senderName),
          message: String(data.message || message),
          created: String(data.created_at || new Date().toISOString()),
        },
      },
      201,
    );
  } catch {
    return jsonResponse(
      { ok: false, error: 'Gagal menyimpan ucapan ke Supabase. Coba kembali sebentar lagi.' },
      502,
    );
  }
};
