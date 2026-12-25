# Undangan Pernikahan Digital (Astro 5 + Svelte 5 + Supabase)

Platform undangan pernikahan digital ringan dan cepat untuk dibuka di dalam WhatsApp in-app WebView, dibangun menggunakan **Astro 5 (SSR)**, **Svelte 5**, dan **Supabase** (Postgres + Storage + RLS) — **tanpa Docker** dan siap di-deploy ke **Cloudflare Pages** maupun **Vercel**.

Tanpa Next.js, tanpa Nuxt, tanpa fitur Amplop Digital, dan tanpa RSVP — fokus pada estetika modern dengan pembuka gunungan wayang 3D, tautan tamu dinamis dengan Open Graph preview SSR, untaian **Ucapan** doa, serta **pengiriman WhatsApp dari Excel** di `/admin`.

## Fitur Utama

- **Gunungan Wayang 3D**: gunungan (kayon) di layar pembuka terbelah dua dengan halus (`rotateY` + `translateX`) saat tombol **Buka Undangan** diklik, lengkap dengan tombol **Tutup Gerbang** di bilah atas untuk memutar ulang.
- **Format URL Tamu Dinamis**:
  - Path slug: `/putri_majid/to=al` atau `/putri_majid/to=Budi+Santoso`
  - Query param: `/putri_majid?to=Budi+Santoso`
  - Hash fallback: `/putri_majid#to=Keluarga+Ahmad`
- **Dynamic Open Graph (SSR)**: merender `og:title`, `og:description`, `og:image`, dan `og:url` dari data Supabase untuk pratinjau tautan di WhatsApp.
- **Paralaks & Musik Latar**: efek gulir halus pada gambar *hero pendopo* (menghormati `prefers-reduced-motion`) dan lagu yang diunggah lewat `/admin` dengan tombol mute/unmute. Tanpa lagu, undangan memainkan nada gamelan bawaan dari Web Audio API.
- **Galeri Ganti Adegan**: gunungan ditarik melintasi foto seperti dalang berganti adegan; foto berikutnya muncul sebagai bayangan wayang lalu menyala. Tampil setelah ada foto di `/admin`.
- **Hitung Mundur & Ekspor `.ics`**: hitung mundur waktu nyata serta tautan Google Maps dan unduh file kalender `.ics` untuk setiap sesi acara.
- **Kirim Ucapan (Supabase)**: form doa dan ucapan yang tervalidasi di server (`POST /api/wishes`), aman terhadap XSS, dan langsung tersimpan ke tabel `public.wishes`.
- **Auto-Detect Adapter Deployment**: [astro.config.mjs](./astro.config.mjs) otomatis memilih:
  - **Vercel** (`@astrojs/vercel`) saat `VERCEL=1` atau `DEPLOY_TARGET=vercel`
  - **Cloudflare Workers/Pages** (`@astrojs/cloudflare`) saat `WORKERS_CI=1`, `CF_PAGES=1`, atau `DEPLOY_TARGET=cloudflare`
  - **Node standalone** (`@astrojs/node`) untuk menjalankan build lokal

## Menjalankan Secara Lokal

### 1. Pasang dependensi & siapkan `.env`

```powershell
npm install
Copy-Item .env.example .env
```

Isi kredensial Supabase di `.env` (keduanya dibaca server-side SSR):

```env
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
SUPABASE_STORAGE_BUCKET=wedding-photos
PUBLIC_SITE_URL=http://localhost:4321
PUBLIC_DEFAULT_SLUG=putri_majid
```

> Klien di [src/lib/supabase.ts](./src/lib/supabase.ts) juga otomatis mendukung nama alternatif `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`, dan `PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

### 2. Jalankan Skema & Seed di Supabase

1. Buka **Supabase Dashboard → SQL Editor → New query**.
2. Salin seluruh isi [supabase_schema.sql](./supabase_schema.sql) lalu klik **Run**.

Skrip ini otomatis membuat:
- Tabel `public.invitations` + trigger `updated_at`
- Tabel `public.wishes` + validasi panjang + indeks `(invitation, created_at desc)`
- Aturan **Row Level Security (RLS)**:
  - `invitations`: baca publik hanya bila `is_published = true`
  - `wishes`: baca & tambah publik khusus untuk undangan yang `is_published = true`
- Storage bucket publik **`wedding-photos`**
- Seed awal undangan **`putri_majid`** beserta 3 contoh ucapan doa

*(Opsional)* Untuk mengganti foto dari Supabase Storage:
1. Unggah `hero-pendopo.jpg`, `couple-portrait.jpg`, dan foto detail Anda ke **Storage → `wedding-photos`**.
2. Di **Table Editor → `invitations`**, isi kolom `hero_photo`, `couple_photo`, dan `detail_photo` dengan nama file (mis. `hero-pendopo.jpg`) atau URL penuh `https://...`. Bila dikosongkan, aplikasi otomatis memakai foto lokal di `public/images/`.

### Halaman Admin (`/admin`)

1. **Authentication → Users → Add user**: buat akun dengan email dan kata sandi, centang **Auto Confirm User**.
2. Ganti `GANTI_EMAIL_ANDA` di [supabase_admin.sql](./supabase_admin.sql) dengan email itu, lalu jalankan di **SQL Editor**.
3. Buka `/admin`, masuk, ubah data atau unggah foto, lalu tekan **Simpan**. Foto dikecilkan otomatis, dan label tanggal serta jam `.ics` dihitung dari jam WIB yang diisi.
4. **Lagu**: unggah MP3 atau M4A (maksimal 10 MB, idealnya di bawah 3 MB), lalu tekan **Simpan**. Untuk database yang dibuat sebelum fitur ini ada, jalankan dulu di **SQL Editor**: `alter table public.invitations add column if not exists song text not null default '';`
5. **Galeri**: pilih beberapa foto sekaligus (paling banyak 20), urutkan, lalu tekan **Simpan**. Untuk database lama: `alter table public.invitations add column if not exists gallery jsonb not null default '[]'::jsonb;`
6. **Kirim WA**: unggah `.xlsx` dengan kolom **Nama** dan **Nomor WA** ([contoh](./public/contoh-tamu.xlsx)), lalu tekan **Kirim berikutnya**. Chat tamu terbuka dengan pesan dan tautan pribadinya; tombol kirim tetap ditekan di WhatsApp. Daftar dan tanda "sudah dibuka" hanya tersimpan di browser itu (`localStorage`), jadi isi `PUBLIC_SITE_URL` dengan domain asli dan pakai perangkat yang sama sampai selesai.

### 3. Jalankan Server Pengembangan

```powershell
npm run dev
```

Uji tautan tamu:
- `http://localhost:4321/putri_majid/to=al`
- `http://localhost:4321/putri_majid?to=Budi+Santoso`
- `http://localhost:4321/putri_majid#to=Keluarga+Ahmad`

## Deploy ke Vercel atau Cloudflare

Karena sudah memakai **Supabase**, tidak perlu hosting database tambahan!

### Opsi A — Deploy ke Vercel

1. Push repo ke GitHub/GitLab.
2. Di Vercel, klik **Add New Project** → pilih repo ini.
3. Framework otomatis terdeteksi sebagai **Astro** (`Build Command`: `npm run build`).
4. Tambahkan Environment Variables di Vercel:
   - `SUPABASE_URL`
   - `SUPABASE_KEY`
   - `SUPABASE_STORAGE_BUCKET` = `wedding-photos`
   - `PUBLIC_SITE_URL` = `https://www.mop.my.id` (atau domain Vercel Anda)
   - `PUBLIC_DEFAULT_SLUG` = `putri_majid`
5. Klik **Deploy**.

### Opsi B — Deploy ke Cloudflare Workers

Konfigurasinya ada di [wrangler.jsonc](./wrangler.jsonc).

1. Push repo ke GitHub/GitLab.
2. Di Cloudflare Dashboard → **Workers & Pages → Create** → hubungkan repo ini.
3. Pengaturan build:
   - **Build command**: `npm run build`
   - **Deploy command**: `npx wrangler deploy`
4. Setelah deploy pertama, isi **Settings → Variables and Secrets** milik Worker (bukan variabel di bagian Build):
   - `SUPABASE_URL`
   - `SUPABASE_KEY`
   - `SUPABASE_STORAGE_BUCKET` = `wedding-photos`
   - `PUBLIC_SITE_URL` = alamat website, misalnya `https://www.mop.my.id`
   - `PUBLIC_DEFAULT_SLUG` = `putri_majid`

Cloudflare Pages juga didukung: framework `Astro`, build `npm run build`, output `dist`, dengan variabel yang sama.

## Menguji Build Lokal (PowerShell)

```powershell
# Node lokal
npm run build

# Vercel
$env:DEPLOY_TARGET="vercel"; npm run build; Remove-Item Env:DEPLOY_TARGET

# Cloudflare
$env:DEPLOY_TARGET="cloudflare"; npm run build; Remove-Item Env:DEPLOY_TARGET
```

## Catatan Keamanan

- Jangan commit file `.env` atau `service_role` key ke Git.
- Gunakan `anon` / `publishable` key pada `SUPABASE_KEY` — semua akses publik sudah dibatasi oleh **RLS** di `supabase_schema.sql`.
- Semua ucapan divalidasi di [src/pages/api/wishes.ts](./src/pages/api/wishes.ts) dan dirender tanpa `innerHTML` / `{@html}` agar aman dari XSS.
