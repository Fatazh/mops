# Undangan Pernikahan Putri & Majid

Undangan digital pribadi satu halaman. Konten utama (nama lengkap, orang tua,
tanggal, waktu, lokasi, dan tautan peta) berada di objek `wedding` pada
`app/wedding-invitation.tsx` agar mudah disesuaikan.

## Mengaktifkan ucapan dengan Supabase

1. Salin `.env.example` menjadi `.env.local` dan isi URL serta anon key Supabase.
2. Tabel bawaan bernama `ucapan` dengan kolom `id`, `nama`, `pesan`, dan `asal`.
3. Aktifkan Row Level Security (RLS). Beri akses `SELECT` dan `INSERT` untuk
   pengunjung anonim, tetapi jangan beri akses `UPDATE` atau `DELETE`.

Jangan pernah memakai service-role key di frontend.
