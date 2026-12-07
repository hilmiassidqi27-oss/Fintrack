"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { LockKeyhole, Wallet } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const params = useSearchParams();
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  async function submit(e:React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const supabase = createClient();
      const {error} = await supabase.auth.signInWithPassword({email:email.trim(),password});
      if (error) throw error;
      const next = params.get("next");
      router.replace(next && next.startsWith("/") && !next.startsWith("//") ? next : "/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login gagal. Periksa kembali data akun.");
    } finally { setBusy(false); }
  }
  return <main className="min-h-screen flex items-center justify-center px-5 py-10" style={{background:"var(--bg)",color:"var(--text)"}}>
    <section className="panel w-full max-w-md p-7">
      <div className="flex items-center gap-3 mb-8"><span className="p-3 rounded-xl text-white" style={{background:"var(--green)"}}><Wallet size={24}/></span><div><h1 className="text-2xl font-bold">FinTrack</h1><p className="muted text-sm">Keuangan pribadi, lebih terarah.</p></div></div>
      <h2 className="text-xl font-semibold">Selamat datang kembali</h2><p className="muted text-sm mt-1 mb-6">Masuk untuk melihat ringkasan keuanganmu.</p>
      <form onSubmit={submit} className="grid gap-4">
        <label className="grid gap-1 text-sm font-medium">Email<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="nama@email.com" className="w-full rounded-lg border p-3 bg-transparent" style={{borderColor:"var(--line)"}}/></label>
        <label className="grid gap-1 text-sm font-medium">Password<input type="password" autoComplete="current-password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Minimal 8 karakter" className="w-full rounded-lg border p-3 bg-transparent" style={{borderColor:"var(--line)"}}/></label>
        {error && <p role="alert" className="text-sm" style={{color:"var(--red)"}}>{error}</p>}
        <button disabled={busy} className="w-full rounded-lg p-3 text-white font-semibold disabled:opacity-60" style={{background:"var(--green)"}}>{busy?"Memproses…":"Masuk"}</button>
      </form>
      <p className="muted text-sm text-center mt-6">Belum punya akun? <Link className="font-semibold" style={{color:"var(--green)"}} href="/register">Daftar sekarang</Link></p>
      <p className="muted text-xs flex items-center justify-center gap-2 mt-6"><LockKeyhole size={13}/> Data akun dilindungi autentikasi Supabase.</p>
    </section>
  </main>;
}
