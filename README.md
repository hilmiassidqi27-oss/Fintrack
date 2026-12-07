# FinTrack

Aplikasi PWA pencatatan keuangan pribadi berbasis Next.js dan Supabase.

## Status Phase 2

- Login email/password: implemented
- Registrasi email/password: implemented
- Email confirmation callback: implemented
- Session refresh and protected routes: implemented
- Dashboard sign out: implemented
- Profile creation trigger and Row Level Security: defined in SQL migration
- CRUD transaksi lengkap, laporan, PWA offline strategy, dan production audit: belum selesai

## Stack

- Next.js App Router + TypeScript
- Tailwind CSS
- Supabase Auth + PostgreSQL + RLS
- Recharts
- Vercel

## Menjalankan lokal

```bash
npm install
cp .env.example .env.local
# Isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY
npm run dev
```

## Setup Supabase

1. Buat project di Supabase.
2. Salin Project URL dan anon/publishable key ke `.env.local`.
3. Jalankan `supabase/migrations/001_initial_schema.sql` di Supabase SQL Editor.
4. Di Authentication → URL Configuration, atur Site URL ke URL aplikasi lokal/deployment.
5. Tambahkan Redirect URL `http://localhost:3000/auth/callback` dan URL production `https://DOMAIN-ANDA/auth/callback`.
6. Atur email provider dan SMTP/email confirmation sesuai kebutuhan.
7. Jalankan aplikasi dan uji register, verifikasi email, login, dashboard, serta logout.

## Environment

Lihat `.env.example`. Hanya gunakan Supabase publishable/anon key di browser. Jangan pernah menaruh service-role key di frontend, repository, atau environment variable yang diawali `NEXT_PUBLIC_`.

## Keamanan

- Middleware memeriksa session melalui `supabase.auth.getUser()` dan melindungi halaman aplikasi.
- RLS membatasi profile dan transaksi berdasarkan `auth.uid()`.
- Callback memvalidasi path redirect agar tidak menjadi open redirect.
- Jangan gunakan data keuangan nyata sampai konfigurasi Supabase, RLS, test suite, backup/restore, dan audit keamanan diverifikasi.
