"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Wallet } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const AUTH_CALLBACK_URL = "https://fintrack-hilmiassidqi27-oss-projects.vercel.app/auth/callback?next=/";

export default function RegisterPage() {
  const router=useRouter();
  const [name,setName]=useState("");
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  async function submit(e:React.FormEvent<HTMLFormElement>) {
    e.preventDefault();setBusy(true);setError("");setNotice("");
    if(password.length<8){setError("Password minimal 8 karakter.");setBusy(false);return;}
    try {
      const supabase=createClient();
      const {data,error}=await supabase.auth.signUp({
        email:email.trim(),password,
        options:{data:{full_name:name.trim()},emailRedirectTo:AUTH_CALLBACK_URL}
      });
      if(error) throw error;
      if(data.session){router.replace("/");router.refresh();}
      else setNotice("Pendaftaran berhasil. Silakan periksa email untuk memverifikasi akun sebelum login.");
    } catch(err) {
      setError(err instanceof Error?err.message:"Pendaftaran gagal. Silakan coba lagi.");
    } finally {setBusy(false);}
  }
  return <main className="min-h-screen flex items-center justify-center px-5 py-10" style={{background:"var(--bg)",color:"var(--text)"}}>
    <section className="panel w-full max-w-md p-7">
      <div className="flex items-center gap-3 mb-8"><span className="p-3 rounded-xl text-white" style={{background:"var(--green)"}}><Wallet size={24}/></span><div><h1 className="text-2xl font-bold">FinTrack</h1><p className="muted text-sm">Mulai kelola keuanganmu.</p></div></div>
      <h2 className="text-xl font-semibold">Buat akun</h2><p className="muted text-sm mt-1 mb-6">Daftar untuk menyimpan catatan keuangan di cloud.</p>
      <form onSubmit={submit} className="grid gap-4">
        <label className="grid gap-1 text-sm font-medium">Nama lengkap<input autoComplete="name" required maxLength={80} value={name} onChange={e=>setName(e.target.value)} placeholder="Nama kamu" className="w-full rounded-lg border p-3 bg-transparent" style={{borderColor:"var(--line)"}}/></label>
        <label className="grid gap-1 text-sm font-medium">Email<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="nama@email.com" className="w-full rounded-lg border p-3 bg-transparent" style={{borderColor:"var(--line)"}}/></label>
        <label className="grid gap-1 text-sm font-medium">Password<input type="password" autoComplete="new-password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Minimal 8 karakter" className="w-full rounded-lg border p-3 bg-transparent" style={{borderColor:"var(--line)"}}/></label>
        <p className="muted text-xs">Gunakan password unik dan jangan membagikannya kepada siapa pun.</p>
        {error&&<p role="alert" className="text-sm" style={{color:"var(--red)"}}>{error}</p>}
        {notice&&<p role="status" className="text-sm" style={{color:"var(--green)"}}>{notice}</p>}
        <button disabled={busy} className="w-full rounded-lg p-3 text-white font-semibold disabled:opacity-60" style={{background:"var(--green)"}}>{busy?"Membuat akun…":"Buat akun"}</button>
      </form>
      <p className="muted text-sm text-center mt-6">Sudah punya akun? <Link className="font-semibold" style={{color:"var(--green)"}} href="/login">Masuk</Link></p>
    </section>
  </main>;
}
