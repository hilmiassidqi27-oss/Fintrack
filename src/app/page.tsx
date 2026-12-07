"use client";
import {useEffect,useMemo,useState} from "react";
import {ArrowDownLeft,ArrowUpRight,Plus,Wallet,Sun,Moon,LogOut} from "lucide-react";
import {createClient} from "@/lib/supabase/client";
import {calculateBalance,formatIDR,type Transaction} from "@/lib/finance";
export default function Home(){
 const [transactions,setTransactions]=useState<Transaction[]>([]);
 const [opening,setOpening]=useState(0),[loading,setLoading]=useState(true),[dark,setDark]=useState(false);
 const [showForm,setShowForm]=useState(false),[type,setType]=useState<"income"|"expense">("expense");
 const [amount,setAmount]=useState(""),[description,setDescription]=useState(""),[date,setDate]=useState(new Date().toISOString().slice(0,10));
 const [message,setMessage]=useState("Memuat data keuangan…");
 const supabase=useMemo(()=>{try{return createClient()}catch{return null}},[]);
 useEffect(()=>{if(!supabase){setMessage("Hubungkan Supabase melalui .env.local untuk menyimpan transaksi.");setLoading(false);return}
 let active=true;(async()=>{const {data:auth}=await supabase.auth.getUser();if(!auth.user){setMessage("Login diperlukan. Authentication UI akan dilengkapi pada tahap berikutnya.");setLoading(false);return}
 const [{data:profile},{data,error}]=await Promise.all([
 supabase.from("profiles").select("opening_balance").eq("id",auth.user.id).maybeSingle(),
 supabase.from("transactions").select("*").order("transaction_date",{ascending:false}).limit(100)]);
 if(!active)return;if(error)setMessage("Gagal memuat transaksi. Periksa database dan RLS.");
 setOpening(Number(profile?.opening_balance??0));setTransactions((data??[]) as Transaction[]);setLoading(false)})();
 return()=>{active=false}},[supabase]);
 const income=transactions.filter(t=>t.type==="income").reduce((s,t)=>s+Number(t.amount),0);
 const expense=transactions.filter(t=>t.type==="expense").reduce((s,t)=>s+Number(t.amount),0);
 const balance=calculateBalance(opening,transactions);
 async function signOut(){ if(!supabase)return; await supabase.auth.signOut(); window.location.href="/login"; }
 async function save(e:React.FormEvent){e.preventDefault();const n=Number(amount);if(!Number.isFinite(n)||n<=0){setMessage("Nominal harus lebih besar dari nol.");return}
 if(!supabase){setMessage("Konfigurasi Supabase belum tersedia.");return}
 const {data:auth}=await supabase.auth.getUser();if(!auth.user){setMessage("Login diperlukan sebelum menyimpan transaksi.");return}
 const {data,error}=await supabase.from("transactions").insert({user_id:auth.user.id,type,amount:n,description:description.trim()||null,transaction_date:date}).select().single();
 if(error){setMessage("Gagal menyimpan transaksi. Periksa konfigurasi database.");return}
 setTransactions(p=>[data as Transaction,...p]);setAmount("");setDescription("");setShowForm(false);setMessage("Transaksi berhasil disimpan.") }
 const field:React.CSSProperties={width:"100%",padding:12,border:"1px solid var(--line)",borderRadius:9,background:"var(--panel)",color:"var(--text)",minWidth:0};
 return <main className={dark?"dark":""} style={{minHeight:"100vh",background:"var(--bg)",color:"var(--text)"}}>
 <div style={{maxWidth:1120,margin:"0 auto",padding:"28px 20px 100px"}}>
 <header style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:34}}>
 <div style={{display:"flex",alignItems:"center",gap:12}}><div style={{background:"var(--green)",color:"white",padding:10,borderRadius:12}}><Wallet size={23}/></div><div><strong style={{fontSize:22}}>FinTrack</strong><div className="muted" style={{fontSize:13}}>Keuangan pribadi, lebih terarah.</div></div></div>
 <div style={{display:"flex",gap:8}}><button aria-label="Ganti tema" onClick={()=>setDark(!dark)} className="panel" style={{padding:10,cursor:"pointer",color:"var(--text)"}}>{dark?<Sun size={19}/>:<Moon size={19}/>}</button><button aria-label="Keluar" onClick={signOut} className="panel" style={{padding:10,cursor:"pointer",color:"var(--text)"}}><LogOut size={19}/></button></div></header>
 <section style={{marginBottom:24}}><p className="muted" style={{marginBottom:8}}>TOTAL SALDO</p><div style={{fontSize:"clamp(32px,6vw,48px)",fontWeight:750}}>{formatIDR(balance)}</div><p className="muted" style={{fontSize:13}}>Saldo awal ditambah pemasukan dikurangi pengeluaran.</p></section>
 <section style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:14,marginBottom:28}}>
 <Summary title="Total pemasukan" value={income} color="var(--green)" icon={<ArrowDownLeft/>}/><Summary title="Total pengeluaran" value={expense} color="var(--red)" icon={<ArrowUpRight/>}/></section>
 <section className="panel" style={{padding:20}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,marginBottom:18}}><div><h2 style={{margin:0,fontSize:18}}>Transaksi terakhir</h2><p className="muted" style={{margin:"5px 0 0",fontSize:13}}>Catatan pemasukan dan pengeluaranmu</p></div><button onClick={()=>setShowForm(!showForm)} style={{background:"var(--green)",color:"white",border:0,borderRadius:10,padding:"11px 14px",display:"flex",alignItems:"center",gap:7,cursor:"pointer"}}><Plus size={17}/>Tambah</button></div>
 {showForm&&<form onSubmit={save} style={{display:"grid",gap:12,gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",padding:16,background:"var(--bg)",borderRadius:12,marginBottom:18}}>
 <select aria-label="Jenis transaksi" value={type} onChange={e=>setType(e.target.value as "income"|"expense")} style={field}><option value="expense">Pengeluaran</option><option value="income">Pemasukan</option></select>
 <input aria-label="Nominal" placeholder="Nominal (Rp)" inputMode="numeric" value={amount} onChange={e=>setAmount(e.target.value)} style={field} required/>
 <input aria-label="Deskripsi" placeholder="Deskripsi" value={description} onChange={e=>setDescription(e.target.value)} style={field}/>
 <input aria-label="Tanggal transaksi" type="date" value={date} onChange={e=>setDate(e.target.value)} style={field} required/>
 <button type="submit" style={{background:"var(--green)",color:"white",border:0,borderRadius:9,padding:12,cursor:"pointer"}}>Simpan transaksi</button></form>}
 <p className="muted" role="status" style={{fontSize:13}}>{message}</p>
 {loading?<p className="muted">Memuat…</p>:transactions.length===0?<div style={{textAlign:"center",padding:"38px 12px"}}><Wallet size={30} color="var(--muted)"/><p style={{fontWeight:600}}>Belum ada transaksi</p><p className="muted" style={{fontSize:13}}>Mulai dengan mencatat pemasukan atau pengeluaran pertamamu.</p></div>:
 <div>{transactions.slice(0,10).map(tx=><div key={tx.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"14px 0",borderTop:"1px solid var(--line)",gap:12}}><div><strong style={{fontSize:14}}>{tx.description||(tx.type==="income"?"Pemasukan":"Pengeluaran")}</strong><div className="muted" style={{fontSize:12,marginTop:4}}>{tx.transaction_date}</div></div><strong style={{color:tx.type==="income"?"var(--green)":"var(--red)",whiteSpace:"nowrap"}}>{tx.type==="income"?"+ ":"− "}{formatIDR(Number(tx.amount))}</strong></div>)}</div>}</section>
 <footer className="muted" style={{fontSize:12,textAlign:"center",padding:24}}>FinTrack · Catat dengan sadar, kelola dengan bijak.</footer></div></main>
}
function Summary({title,value,color,icon}:{title:string;value:number;color:string;icon:React.ReactNode}){
 return <div className="panel" style={{padding:18}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}><span className="muted" style={{fontSize:13}}>{title}</span><span style={{color}}>{icon}</span></div><div style={{fontSize:23,fontWeight:700,marginTop:12}}>{formatIDR(value)}</div></div>
}
