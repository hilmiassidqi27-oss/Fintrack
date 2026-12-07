# FinTrack

Aplikasi PWA pencatatan keuangan pribadi berbasis Next.js dan Supabase.

## Status
Starter MVP: dashboard awal dan skema database. Authentication UI lengkap, CRUD penuh, laporan, sinkronisasi offline, dan audit keamanan masih perlu diselesaikan sebelum production.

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
# Isi URL project dan anon key Supabase
npm run dev
```

Jalankan SQL pada `supabase/migrations/001_initial_schema.sql` di Supabase SQL Editor.

## Environment
Lihat `.env.example`. Jangan pernah mengekspos Supabase service-role key ke browser.

## Catatan
Jangan gunakan data keuangan nyata hingga authentication flow, CRUD lengkap, RLS, backup/restore, dan pengujian keamanan diverifikasi.
