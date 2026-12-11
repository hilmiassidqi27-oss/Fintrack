"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import type { FormEvent, ReactNode } from "react";
import {
  ArrowDownLeft, ArrowUpRight, Plus, Wallet, Sun, Moon, LogOut,
  Pencil, Trash2, Search, X, Tags, RefreshCw, Settings2, CalendarDays, TrendingUp, Download, Eye, EyeOff, LayoutDashboard, Receipt, ChartNoAxesCombined, PiggyBank, CalendarClock,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { createClient } from "@/lib/supabase/client";
import { calculateBalance, formatIDR, type Transaction, type TransactionType } from "@/lib/finance";

type Category = { id: string; user_id: string | null; name: string; type: TransactionType; icon: string | null };
type TransactionDraft = { type: TransactionType; amount: string; description: string; transaction_date: string; category_id: string };
type Budget = { id: string; user_id: string; category_id: string; month: string; amount: number };
type SavingsGoal = { id: string; user_id: string; title: string; target_amount: number; target_date: string | null; created_at: string };
type GoalContribution = { id: string; goal_id: string; user_id: string; amount: number; contribution_date: string; note: string | null };
type RecurringSchedule = { id: string; user_id: string; title: string; type: TransactionType; amount: number; category_id: string | null; description: string | null; frequency: "daily" | "weekly" | "monthly"; next_run_date: string; schedule_day: number; is_active: boolean };
type Debt = { id: string; user_id: string; creditor: string; debt_type: "credit_card" | "personal_loan" | "mortgage" | "vehicle" | "paylater" | "other"; principal_amount: number; outstanding_amount: number; monthly_payment: number; interest_rate: number; due_date: string | null; status: "active" | "paid"; notes: string | null };
type FinanceDataCache = {
  userId: string;
  cachedAt: number;
  opening: number;
  userName: string;
  transactions: Transaction[];
  categories: Category[];
  budgets: Budget[];
  savingsGoals: SavingsGoal[];
  goalContributions: GoalContribution[];
  recurringSchedules: RecurringSchedule[];
  debts: Debt[];
};

// Module memory only: never persisted to disk or shared between authenticated users.
let financeDataCache: FinanceDataCache | null = null;
const FINANCE_CACHE_TTL_MS = 45_000;
function clearFinanceDataCache() {
  financeDataCache = null;
}
const todayLocal = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const emptyDraft = (): TransactionDraft => ({ type: "expense", amount: "", description: "", transaction_date: todayLocal(), category_id: "" });

type FinanceStatCardProps = {
  label: string;
  value: ReactNode;
  tone?: "default" | "positive";
};

type MotionCardProps = {
  className?: string;
  style?: React.CSSProperties;
  children: ReactNode;
  delay?: number;
};

function MotionCard({ className, style, children, delay = 0 }: MotionCardProps) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      className={className}
      style={style}
      data-motion-card
      initial={reduceMotion ? false : { opacity: 0, y: 16, scale: 0.985 }}
      whileInView={reduceMotion ? undefined : { opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.14 }}
      whileHover={reduceMotion ? undefined : { y: -4, scale: 1.008, transition: { duration: 0.18, ease: "easeOut" } }}
      whileTap={reduceMotion ? undefined : { scale: 0.995 }}
      transition={{ duration: 0.46, ease: "easeOut", delay }}
    >
      {children}
    </motion.div>
  );
}

function FinanceStatCard({ label, value, tone = "default" }: FinanceStatCardProps) {
  return (
    <MotionCard className="finance-stat-card min-w-0 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-3">
      <span className="finance-stat-label block text-[12px] leading-[1.4] font-medium tracking-normal">{label}</span>
      <strong className={`finance-stat-value mt-1.5 block text-[14px] leading-5 font-semibold tabular-nums ${tone === "positive" ? "is-positive" : ""}`}>
        {value}
      </strong>
    </MotionCard>
  );
}

export default function FinTrackApp() {
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();
  const routeKey = pathname.split("/").filter(Boolean)[0] || "dashboard";
  const isDashboard = routeKey === "dashboard";
  const supabase = useMemo(() => createClient(), []);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [savingsGoals, setSavingsGoals] = useState<SavingsGoal[]>([]);
  const [goalContributions, setGoalContributions] = useState<GoalContribution[]>([]);
  const [goalTitle, setGoalTitle] = useState("");
  const [goalTarget, setGoalTarget] = useState("");
  const [goalDate, setGoalDate] = useState("");
  const [contributionInputs, setContributionInputs] = useState<Record<string, string>>({});
  const [recurringSchedules, setRecurringSchedules] = useState<RecurringSchedule[]>([]);
  const [recurringTitle, setRecurringTitle] = useState("");
  const [recurringType, setRecurringType] = useState<TransactionType>("expense");
  const [recurringAmount, setRecurringAmount] = useState("");
  const [recurringCategory, setRecurringCategory] = useState("");
  const [recurringDescription, setRecurringDescription] = useState("");
  const [recurringFrequency, setRecurringFrequency] = useState<"daily" | "weekly" | "monthly">("monthly");
  const [recurringDate, setRecurringDate] = useState(todayLocal());
  const [budgetMonth, setBudgetMonth] = useState(todayLocal().slice(0, 7));
  const [reportPeriod, setReportPeriod] = useState(todayLocal().slice(0, 7));
  const [reportMode, setReportMode] = useState<"month" | "year">("month");
  const [forecastMonths, setForecastMonths] = useState<3 | 6 | 12>(6);
  const [monthlySavingsPlan, setMonthlySavingsPlan] = useState("0");
  const [debts, setDebts] = useState<Debt[]>([]);
  const [debtCreditor, setDebtCreditor] = useState("");
  const [debtType, setDebtType] = useState<Debt["debt_type"]>("other");
  const [debtPrincipal, setDebtPrincipal] = useState("");
  const [debtOutstanding, setDebtOutstanding] = useState("");
  const [debtPayment, setDebtPayment] = useState("");
  const [debtRate, setDebtRate] = useState("0");
  const [debtDueDate, setDebtDueDate] = useState("");
  const [debtNotes, setDebtNotes] = useState("");
  const [budgetCategory, setBudgetCategory] = useState("");
  const [budgetAmount, setBudgetAmount] = useState("");
  const [opening, setOpening] = useState(0);
  const [openingInput, setOpeningInput] = useState("0");
  const [userName, setUserName] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [dark, setDark] = useState(false);
  const [privacyMode, setPrivacyMode] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<TransactionDraft>(emptyDraft());
  const [query, setQuery] = useState("");
  const [filterType, setFilterType] = useState<"all" | TransactionType>("all");
  const [filterMonth, setFilterMonth] = useState("all");
  const [showCategories, setShowCategories] = useState(false);
  const [newCategory, setNewCategory] = useState("");
  const [newCategoryType, setNewCategoryType] = useState<TransactionType>("expense");
  const [showBalance, setShowBalance] = useState(false);
  const [message, setMessage] = useState("Memuat data keuangan…");
  const [error, setError] = useState("");

  const loadData = useCallback(async ({ force = false }: { force?: boolean } = {}) => {
    setLoading(true);
    setError("");
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError || !auth.user) {
      clearFinanceDataCache();
      setError("Sesi login tidak ditemukan. Silakan masuk kembali.");
      setLoading(false);
      return;
    }

    // Verify the authenticated user before consulting the in-memory snapshot.
    const cached = financeDataCache;
    if (!force && cached?.userId === auth.user.id && Date.now() - cached.cachedAt < FINANCE_CACHE_TTL_MS) {
      setOpening(cached.opening);
      setOpeningInput(String(cached.opening));
      setUserName(cached.userName);
      setTransactions(cached.transactions);
      setCategories(cached.categories);
      setBudgets(cached.budgets);
      setSavingsGoals(cached.savingsGoals);
      setGoalContributions(cached.goalContributions);
      setRecurringSchedules(cached.recurringSchedules);
      setDebts(cached.debts);
      setMessage("Data dimuat cepat dari sesi aktif.");
      setLoading(false);
      return;
    }
    if (cached && cached.userId !== auth.user.id) clearFinanceDataCache();

    const [profileResult, transactionResult, categoryResult, budgetResult, goalsResult, contributionsResult, recurringResult, debtResult] = await Promise.all([
      supabase.from("profiles").select("full_name,opening_balance").eq("id", auth.user.id).maybeSingle(),
      supabase.from("transactions").select("*").order("transaction_date", { ascending: false }).order("created_at", { ascending: false }).limit(500),
      supabase.from("categories").select("id,user_id,name,type,icon").order("name", { ascending: true }),
      supabase.from("budgets").select("id,user_id,category_id,month,amount").order("month", { ascending: false }),
      supabase.from("savings_goals").select("id,user_id,title,target_amount,target_date,created_at").order("created_at", { ascending: false }),
      supabase.from("savings_goal_contributions").select("id,goal_id,user_id,amount,contribution_date,note").order("contribution_date", { ascending: false }),
      supabase.from("recurring_transactions").select("id,user_id,title,type,amount,category_id,description,frequency,next_run_date,schedule_day,is_active").order("next_run_date", { ascending: true }),
      supabase.from("debts").select("id,user_id,creditor,debt_type,principal_amount,outstanding_amount,monthly_payment,interest_rate,due_date,status,notes").order("created_at", { ascending: false }),
    ]);
    if (profileResult.error || transactionResult.error || categoryResult.error || budgetResult.error || goalsResult.error || contributionsResult.error || recurringResult.error || debtResult.error) {
      setError([profileResult.error?.message, transactionResult.error?.message, categoryResult.error?.message, budgetResult.error?.message, goalsResult.error?.message, contributionsResult.error?.message, recurringResult.error?.message, debtResult.error?.message].filter(Boolean).join(" · ") || "Gagal memuat data.");
    } else {
      const snapshot: FinanceDataCache = {
        userId: auth.user.id,
        cachedAt: Date.now(),
        opening: Number(profileResult.data?.opening_balance ?? 0),
        userName: profileResult.data?.full_name ?? auth.user.email ?? "",
        transactions: (transactionResult.data ?? []) as Transaction[],
        categories: (categoryResult.data ?? []) as Category[],
        budgets: (budgetResult.data ?? []) as Budget[],
        savingsGoals: (goalsResult.data ?? []) as SavingsGoal[],
        goalContributions: (contributionsResult.data ?? []) as GoalContribution[],
        recurringSchedules: (recurringResult.data ?? []) as RecurringSchedule[],
        debts: (debtResult.data ?? []) as Debt[],
      };
      financeDataCache = snapshot;
      setOpening(snapshot.opening);
      setOpeningInput(String(snapshot.opening));
      setUserName(snapshot.userName);
      setTransactions(snapshot.transactions);
      setCategories(snapshot.categories);
      setBudgets(snapshot.budgets);
      setSavingsGoals(snapshot.savingsGoals);
      setGoalContributions(snapshot.goalContributions);
      setRecurringSchedules(snapshot.recurringSchedules);
      setDebts(snapshot.debts);
      setMessage("Data keuangan berhasil diperbarui.");
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => { void loadData(); }, [loadData]);

  const income = transactions.filter(t => t.type === "income").reduce((sum, t) => sum + Number(t.amount), 0);
  const expense = transactions.filter(t => t.type === "expense").reduce((sum, t) => sum + Number(t.amount), 0);
  const balance = calculateBalance(opening, transactions);
  const monthKey = todayLocal().slice(0, 7);
  const monthlyTransactions = transactions.filter(t => t.transaction_date.startsWith(monthKey));
  const monthIncome = monthlyTransactions.filter(t => t.type === "income").reduce((sum, t) => sum + Number(t.amount), 0);
  const monthExpense = monthlyTransactions.filter(t => t.type === "expense").reduce((sum, t) => sum + Number(t.amount), 0);
  const categoryMap = useMemo(() => new Map(categories.map(c => [c.id, c.name])), [categories]);
  const analyticsMonths = useMemo(() => {
    const result: { key: string; month: string; income: number; expense: number; net: number }[] = [];
    const now = new Date();
    for (let offset = 5; offset >= 0; offset--) {
      const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      const rows = transactions.filter(tx => tx.transaction_date.startsWith(key));
      const inc = rows.filter(tx => tx.type === "income").reduce((s, tx) => s + Number(tx.amount), 0);
      const exp = rows.filter(tx => tx.type === "expense").reduce((s, tx) => s + Number(tx.amount), 0);
      result.push({ key, month: new Intl.DateTimeFormat("id-ID", { month: "short" }).format(date), income: inc, expense: exp, net: inc - exp });
    }
    return result;
  }, [transactions]);
  const expenseByCategory = useMemo(() => {
    const totals = new Map<string, number>();
    transactions.filter(tx => tx.type === "expense" && tx.transaction_date.startsWith(monthKey)).forEach(tx => {
      const name = categoryMap.get(tx.category_id ?? "") ?? "Tanpa kategori";
      totals.set(name, (totals.get(name) ?? 0) + Number(tx.amount));
    });
    return [...totals.entries()].map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount).slice(0, 7);
  }, [transactions, categoryMap, monthKey]);
  const previousMonth = analyticsMonths[4];
  const currentMonth = analyticsMonths[5];
  const hasPreviousExpense = (previousMonth?.expense ?? 0) > 0;
  const hasCurrentExpense = (currentMonth?.expense ?? 0) > 0;
  const expenseChange = hasPreviousExpense ? ((currentMonth.expense - previousMonth.expense) / previousMonth.expense) * 100 : null;
  const expenseChangeMessage = hasPreviousExpense
    ? null
    : hasCurrentExpense
      ? "Belum ada pengeluaran bulan lalu untuk dibandingkan."
      : "Belum ada data pengeluaran untuk dibandingkan.";
  const smartInsights = useMemo(() => {
    const now = new Date();
    const elapsedDays = now.getDate();
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const remainingDays = Math.max(0, daysInMonth - elapsedDays);
    const dailyExpense = monthExpense / Math.max(1, elapsedDays);
    const dailyNet = (monthIncome - monthExpense) / Math.max(1, elapsedDays);
    const projectedExpense = dailyExpense * daysInMonth;
    const projectedBalance = balance + dailyNet * remainingDays;
    const topCategory = expenseByCategory[0] ?? null;
    const savingsRate = monthIncome > 0 ? (monthIncome - monthExpense) / monthIncome * 100 : null;
    const historyKeys = [1, 2, 3].map(offset => {
      const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    });
    const anomalies = expenseByCategory.flatMap(category => {
      const pastTotals = historyKeys.map(key => transactions
        .filter(tx => tx.type === "expense" && tx.transaction_date.startsWith(key) && (categoryMap.get(tx.category_id ?? "") ?? "Tanpa kategori") === category.name)
        .reduce((sum, tx) => sum + Number(tx.amount), 0));
      const average = pastTotals.reduce((sum, value) => sum + value, 0) / pastTotals.length;
      return average >= 100000 && category.amount >= average * 1.5
        ? [{ name: category.name, amount: category.amount, average, increase: (category.amount / average - 1) * 100 }]
        : [];
    }).sort((a, b) => b.increase - a.increase).slice(0, 3);
    return { elapsedDays, daysInMonth, remainingDays, dailyExpense, projectedExpense, projectedBalance, topCategory, savingsRate, anomalies };
  }, [monthExpense, monthIncome, balance, expenseByCategory, transactions, categoryMap]);
  const completedMonthHistory = useMemo(() => {
    const now = new Date();
    return [3, 2, 1].map(offset => {
      const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const key = date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0");
      const rows = transactions.filter(tx => tx.transaction_date.startsWith(key));
      return {
        key,
        income: rows.filter(tx => tx.type === "income").reduce((sum, tx) => sum + Number(tx.amount), 0),
        expense: rows.filter(tx => tx.type === "expense").reduce((sum, tx) => sum + Number(tx.amount), 0),
      };
    });
  }, [transactions]);
  const forecastAverageIncome = completedMonthHistory.reduce((sum, item) => sum + item.income, 0) / 3;
  const forecastAverageExpense = completedMonthHistory.reduce((sum, item) => sum + item.expense, 0) / 3;
  const forecastAverageNet = forecastAverageIncome - forecastAverageExpense;
  const forecastBalance = balance + forecastAverageNet * forecastMonths;
  const plannedMonthlySaving = Math.max(0, Number(monthlySavingsPlan) || 0);
  const plannedSavingTotal = plannedMonthlySaving * forecastMonths;
  const forecastHasHistory = completedMonthHistory.some(item => item.income > 0 || item.expense > 0);
  const activeDebts = debts.filter(item => item.status === "active");
  const totalOutstandingDebt = activeDebts.reduce((sum, item) => sum + Number(item.outstanding_amount), 0);
  const monthlyDebtPayments = activeDebts.reduce((sum, item) => sum + Number(item.monthly_payment), 0);
  const emergencyFundTarget = forecastAverageExpense * 6;
  const emergencyFundProgress = emergencyFundTarget > 0 ? Math.min(100, Math.max(0, balance) / emergencyFundTarget * 100) : 0;
  const currentSavingsRate = forecastAverageIncome > 0 ? forecastAverageNet / forecastAverageIncome * 100 : null;
  const debtToIncome = forecastAverageIncome > 0 ? monthlyDebtPayments / forecastAverageIncome * 100 : null;
  const financialHealthScore = forecastHasHistory ? Math.max(0, Math.min(100,
    (currentSavingsRate === null ? 0 : Math.max(0, Math.min(30, currentSavingsRate)) / 30 * 35) +
    (emergencyFundProgress / 100 * 30) +
    (debtToIncome === null ? 15 : Math.max(0, 20 - Math.min(20, debtToIncome)) / 20 * 20) +
    (forecastAverageNet >= 0 ? 15 : 0)
  )) : null;
  const previousMonthKey = completedMonthHistory[2]?.key ?? "___";
  const spendingPattern = [...new Set(transactions.filter(tx => tx.type === "expense" && tx.transaction_date.startsWith(monthKey)).map(tx => categoryMap.get(tx.category_id ?? "") ?? "Tanpa kategori"))]
    .map(name => {
      const current = transactions.filter(tx => tx.type === "expense" && tx.transaction_date.startsWith(monthKey) && (categoryMap.get(tx.category_id ?? "") ?? "Tanpa kategori") === name).reduce((sum, tx) => sum + Number(tx.amount), 0);
      const previous = transactions.filter(tx => tx.type === "expense" && tx.transaction_date.startsWith(previousMonthKey) && (categoryMap.get(tx.category_id ?? "") ?? "Tanpa kategori") === name).reduce((sum, tx) => sum + Number(tx.amount), 0);
      return { name, current, previous, change: previous > 0 ? ((current - previous) / previous) * 100 : null };
    })
    .sort((a,b) => b.current-a.current).slice(0,4);
  const allocation = [
    { name: "Kebutuhan", percent: 50, amount: forecastAverageIncome * 0.5 },
    { name: "Keinginan", percent: 30, amount: forecastAverageIncome * 0.3 },
    { name: "Tabungan & tujuan", percent: 20, amount: forecastAverageIncome * 0.2 },
  ];
  const savingCapacity = Math.max(0, forecastAverageNet);
  const savingPlanStatus = plannedMonthlySaving === 0 ? "Masukkan target tabungan bulanan untuk melihat simulasi." : plannedMonthlySaving <= savingCapacity ? "Target tabungan berada dalam estimasi surplus rata-rata tiga bulan." : "Target melebihi surplus rata-rata. Pertimbangkan menurunkan target atau mengevaluasi pengeluaran.";

  function exportTransactions() {
    const headers = ["Tanggal", "Jenis", "Kategori", "Deskripsi", "Nominal"];
    const rows = transactions.map(tx => [tx.transaction_date, tx.type === "income" ? "Pemasukan" : "Pengeluaran", categoryMap.get(tx.category_id ?? "") ?? "Tanpa kategori", tx.description ?? "", String(tx.amount)]);
    const csv = [headers, ...rows].map(row => row.map(value => '"' + String(value).replace(/"/g, '""') + '"').join(",")).join("\r\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a"); link.href = url; link.download = "fintrack-transaksi-" + todayLocal() + ".csv"; link.click(); URL.revokeObjectURL(url);
  }

  const reportYear = reportPeriod.slice(0, 4);
  const reportTransactions = transactions.filter(tx => reportMode === "year" ? tx.transaction_date.startsWith(reportYear) : tx.transaction_date.startsWith(reportPeriod));
  const reportIncome = reportTransactions.filter(tx => tx.type === "income").reduce((sum, tx) => sum + Number(tx.amount), 0);
  const reportExpense = reportTransactions.filter(tx => tx.type === "expense").reduce((sum, tx) => sum + Number(tx.amount), 0);
  const reportNet = reportIncome - reportExpense;
  const reportCategoryRows = [...reportTransactions.filter(tx => tx.type === "expense").reduce((map, tx) => { const name = categoryMap.get(tx.category_id ?? "") ?? "Tanpa kategori"; map.set(name, (map.get(name) ?? 0) + Number(tx.amount)); return map; }, new Map<string, number>()).entries()].map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount);
  const reportLabel = reportMode === "year" ? reportYear : new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(new Date(Number(reportYear), Number(reportPeriod.slice(5, 7)) - 1, 1));
  function exportFinancialReport() {
    const headers = ["Tanggal", "Jenis", "Kategori", "Deskripsi", "Nominal"];
    const rows = reportTransactions.map(tx => [tx.transaction_date, tx.type === "income" ? "Pemasukan" : "Pengeluaran", categoryMap.get(tx.category_id ?? "") ?? "Tanpa kategori", tx.description ?? "", String(tx.amount)]);
    const summary = [["Laporan FinTrack", reportLabel], ["Total pemasukan", String(reportIncome)], ["Total pengeluaran", String(reportExpense)], ["Arus kas bersih", String(reportNet)], [], headers, ...rows];
    const csv = summary.map(row => row.map(value => '"' + String(value ?? "").replace(/"/g, '""') + '"').join(",")).join("\r\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = "fintrack-laporan-" + (reportMode === "year" ? reportYear : reportPeriod) + ".csv"; link.click(); URL.revokeObjectURL(url);
  }
  function printFinancialReport() {
    const popup = window.open("", "_blank", "width=900,height=700");
    if (!popup) { setError("Pop-up diblokir browser. Izinkan pop-up untuk mencetak laporan."); return; }
    const safe = (value: string) => value.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char] ?? char));
    const rows = reportTransactions.map(tx => "<tr><td>" + safe(tx.transaction_date) + "</td><td>" + (tx.type === "income" ? "Pemasukan" : "Pengeluaran") + "</td><td>" + safe(categoryMap.get(tx.category_id ?? "") ?? "Tanpa kategori") + "</td><td>" + safe(tx.description ?? "-") + "</td><td class='amount'>" + safe(formatIDR(Number(tx.amount))) + "</td></tr>").join("");
    const categoriesHtml = reportCategoryRows.map(item => "<tr><td>" + safe(item.name) + "</td><td class='amount'>" + safe(formatIDR(item.amount)) + "</td></tr>").join("");
    popup.document.write("<!doctype html><html lang='id'><head><meta charset='utf-8'><title>Laporan FinTrack - " + safe(reportLabel) + "</title><style>body{font:14px Arial,sans-serif;color:#17202a;margin:32px}h1{margin-bottom:4px}.muted{color:#64748b}.cards{display:flex;gap:12px;margin:22px 0}.card{border:1px solid #dbe2ea;padding:14px;flex:1;border-radius:8px}.value{font-size:18px;font-weight:bold;margin-top:7px}table{width:100%;border-collapse:collapse;margin:12px 0 24px}th,td{border-bottom:1px solid #e2e8f0;padding:9px;text-align:left}th{background:#f1f5f9}.amount{text-align:right;white-space:nowrap}.positive{color:#16834b}.negative{color:#c0392b}.section{margin-top:28px}@media print{body{margin:12mm}}</style></head><body><h1>FinTrack</h1><div class='muted'>Laporan keuangan · " + safe(reportLabel) + "</div><div class='cards'><div class='card'>Total pemasukan<div class='value positive'>" + safe(formatIDR(reportIncome)) + "</div></div><div class='card'>Total pengeluaran<div class='value negative'>" + safe(formatIDR(reportExpense)) + "</div></div><div class='card'>Arus kas bersih<div class='value'>" + safe(formatIDR(reportNet)) + "</div></div></div><h2 class='section'>Pengeluaran per kategori</h2><table><thead><tr><th>Kategori</th><th class='amount'>Total</th></tr></thead><tbody>" + (categoriesHtml || "<tr><td colspan='2'>Belum ada pengeluaran</td></tr>") + "</tbody></table><h2 class='section'>Rincian transaksi</h2><table><thead><tr><th>Tanggal</th><th>Jenis</th><th>Kategori</th><th>Deskripsi</th><th class='amount'>Nominal</th></tr></thead><tbody>" + (rows || "<tr><td colspan='5'>Belum ada transaksi pada periode ini</td></tr>") + "</tbody></table><script>window.onload=()=>window.print()</script></body></html>");
    popup.document.close();
  }

  const selectedBudgetDate = `${budgetMonth}-01`;
  const monthlyBudgets = budgets.filter(item => item.month === selectedBudgetDate);
  const budgetRows = monthlyBudgets.map(item => {
    const category = categories.find(c => c.id === item.category_id);
    const spent = transactions.filter(tx => tx.type === "expense" && tx.category_id === item.category_id && tx.transaction_date.startsWith(budgetMonth)).reduce((sum, tx) => sum + Number(tx.amount), 0);
    return { ...item, categoryName: category?.name ?? "Kategori dihapus", spent, percent: Number(item.amount) > 0 ? spent / Number(item.amount) * 100 : 0 };
  });
  const totalBudget = budgetRows.reduce((sum, item) => sum + Number(item.amount), 0);
  const totalBudgetSpent = budgetRows.reduce((sum, item) => sum + item.spent, 0);
  async function saveBudget(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const amount = Number(budgetAmount);
    if (!budgetCategory || !Number.isFinite(amount) || amount <= 0 || amount > 9999999999999999) { setError("Pilih kategori dan masukkan anggaran yang valid."); return; }
    setBusy(true); setError(""); clearFinanceDataCache();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { setError("Sesi login berakhir. Silakan masuk kembali."); setBusy(false); return; }
    const { data, error } = await supabase.from("budgets").upsert({ user_id: auth.user.id, category_id: budgetCategory, month: selectedBudgetDate, amount }, { onConflict: "user_id,category_id,month" }).select("id,user_id,category_id,month,amount").single();
    if (error) setError(error.message);
    else { setBudgets(current => [...current.filter(item => !(item.category_id === budgetCategory && item.month === selectedBudgetDate)), data as Budget]); setBudgetAmount(""); setMessage("Anggaran berhasil disimpan."); }
    clearFinanceDataCache();
    setBusy(false);
  }
  async function deleteBudget(id: string) {
    if (!window.confirm("Hapus anggaran kategori ini?")) return;
    setBusy(true); setError(""); clearFinanceDataCache();
    const { error } = await supabase.from("budgets").delete().eq("id", id);
    if (error) setError(error.message);
    else { setBudgets(current => current.filter(item => item.id !== id)); setMessage("Anggaran berhasil dihapus."); }
    clearFinanceDataCache();
    setBusy(false);
  }

  async function createDebt(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const principal = Number(debtPrincipal), outstanding = Number(debtOutstanding), payment = Number(debtPayment || 0), rate = Number(debtRate || 0);
    if (!debtCreditor.trim() || debtCreditor.trim().length > 100 || !Number.isFinite(principal) || principal <= 0 || !Number.isFinite(outstanding) || outstanding < 0 || outstanding > principal || !Number.isFinite(payment) || payment < 0 || !Number.isFinite(rate) || rate < 0 || rate > 100) {
      setError("Periksa kembali data utang. Sisa utang tidak boleh melebihi pokok awal."); return;
    }
    setBusy(true); setError(""); clearFinanceDataCache();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { setError("Sesi login berakhir. Silakan masuk kembali."); setBusy(false); return; }
    const { data, error } = await supabase.from("debts").insert({ user_id: auth.user.id, creditor: debtCreditor.trim(), debt_type: debtType, principal_amount: principal, outstanding_amount: outstanding, monthly_payment: payment, interest_rate: rate, due_date: debtDueDate || null, notes: debtNotes.trim() || null, status: outstanding === 0 ? "paid" : "active" }).select("id,user_id,creditor,debt_type,principal_amount,outstanding_amount,monthly_payment,interest_rate,due_date,status,notes").single();
    if (error) setError(error.message);
    else { setDebts(current => [data as Debt, ...current]); setDebtCreditor(""); setDebtPrincipal(""); setDebtOutstanding(""); setDebtPayment(""); setDebtRate("0"); setDebtDueDate(""); setDebtNotes(""); setMessage("Utang berhasil dicatat."); }
    clearFinanceDataCache();
    setBusy(false);
  }
  async function updateDebtBalance(debt: Debt) {
    const raw = window.prompt("Masukkan sisa utang terbaru (Rp):", String(debt.outstanding_amount));
    if (raw === null) return;
    const amount = Number(raw);
    if (!Number.isFinite(amount) || amount < 0 || amount > Number(debt.principal_amount)) { setError("Nominal sisa utang tidak valid."); return; }
    setBusy(true); setError(""); clearFinanceDataCache();
    const { data, error } = await supabase.from("debts").update({ outstanding_amount: amount, status: amount === 0 ? "paid" : "active", updated_at: new Date().toISOString() }).eq("id", debt.id).select("id,user_id,creditor,debt_type,principal_amount,outstanding_amount,monthly_payment,interest_rate,due_date,status,notes").single();
    if (error) setError(error.message);
    else { setDebts(current => current.map(item => item.id === debt.id ? data as Debt : item)); setMessage("Sisa utang berhasil diperbarui."); }
    clearFinanceDataCache();
    setBusy(false);
  }
  async function deleteDebt(debt: Debt) {
    if (!window.confirm("Hapus catatan utang " + debt.creditor + "?")) return;
    setBusy(true); setError(""); clearFinanceDataCache();
    const { error } = await supabase.from("debts").delete().eq("id", debt.id);
    if (error) setError(error.message);
    else { setDebts(current => current.filter(item => item.id !== debt.id)); setMessage("Catatan utang dihapus."); }
    clearFinanceDataCache();
    setBusy(false);
  }

  async function createSavingsGoal(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const target = Number(goalTarget);
    const title = goalTitle.trim();
    if (!title || title.length > 100 || !Number.isFinite(target) || target <= 0 || target > 9999999999999999) { setError("Masukkan nama target dan nominal yang valid."); return; }
    setBusy(true); setError(""); clearFinanceDataCache();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { setError("Sesi login berakhir. Silakan masuk kembali."); setBusy(false); return; }
    const { data, error } = await supabase.from("savings_goals").insert({ user_id: auth.user.id, title, target_amount: target, target_date: goalDate || null }).select("id,user_id,title,target_amount,target_date,created_at").single();
    if (error) setError(error.message);
    else { setSavingsGoals(current => [data as SavingsGoal, ...current]); setGoalTitle(""); setGoalTarget(""); setGoalDate(""); setMessage("Target tabungan berhasil dibuat."); }
    clearFinanceDataCache();
    setBusy(false);
  }
  async function addGoalContribution(goalId: string) {
    const amount = Number(contributionInputs[goalId] ?? "");
    if (!Number.isFinite(amount) || amount <= 0 || amount > 9999999999999999) { setError("Nominal setoran harus lebih besar dari nol."); return; }
    setBusy(true); setError(""); clearFinanceDataCache();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { setError("Sesi login berakhir. Silakan masuk kembali."); setBusy(false); return; }
    const { data, error } = await supabase.from("savings_goal_contributions").insert({ user_id: auth.user.id, goal_id: goalId, amount, contribution_date: todayLocal() }).select("id,goal_id,user_id,amount,contribution_date,note").single();
    if (error) setError(error.message);
    else { setGoalContributions(current => [data as GoalContribution, ...current]); setContributionInputs(current => ({ ...current, [goalId]: "" })); setMessage("Setoran tabungan berhasil dicatat."); }
    clearFinanceDataCache();
    setBusy(false);
  }
  async function deleteSavingsGoal(goalId: string) {
    if (!window.confirm("Hapus target ini beserta riwayat setorannya?")) return;
    setBusy(true); setError(""); clearFinanceDataCache();
    const { error } = await supabase.from("savings_goals").delete().eq("id", goalId);
    if (error) setError(error.message);
    else { setSavingsGoals(current => current.filter(goal => goal.id !== goalId)); setGoalContributions(current => current.filter(item => item.goal_id !== goalId)); setMessage("Target tabungan berhasil dihapus."); }
    clearFinanceDataCache();
    setBusy(false);
  }
  async function createRecurringSchedule(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const amount = Number(recurringAmount);
    const title = recurringTitle.trim();
    if (!title || title.length > 100 || !Number.isFinite(amount) || amount <= 0 || amount > 9999999999999999) { setError("Isi nama jadwal dan nominal yang valid."); return; }
    if (recurringDate < todayLocal()) { setError("Tanggal mulai tidak boleh sebelum hari ini."); return; }
    setBusy(true); setError(""); clearFinanceDataCache();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { setError("Sesi login berakhir. Silakan masuk kembali."); setBusy(false); return; }
    const { data, error } = await supabase.from("recurring_transactions").insert({
      user_id: auth.user.id, title, type: recurringType, amount,
      category_id: recurringCategory || null, description: recurringDescription.trim() || null,
      frequency: recurringFrequency, next_run_date: recurringDate,
      schedule_day: Number(recurringDate.slice(8, 10)), is_active: true,
    }).select("id,user_id,title,type,amount,category_id,description,frequency,next_run_date,schedule_day,is_active").single();
    if (error) setError(error.message);
    else {
      setRecurringSchedules(current => [...current, data as RecurringSchedule].sort((a,b)=>a.next_run_date.localeCompare(b.next_run_date)));
      setRecurringTitle(""); setRecurringAmount(""); setRecurringDescription(""); setRecurringCategory("");
      setMessage("Jadwal transaksi rutin berhasil dibuat.");
    }
    clearFinanceDataCache();
    setBusy(false);
  }
  async function toggleRecurringSchedule(schedule: RecurringSchedule) {
    setBusy(true); setError(""); clearFinanceDataCache();
    const { data, error } = await supabase.from("recurring_transactions").update({ is_active: !schedule.is_active, updated_at: new Date().toISOString() }).eq("id", schedule.id).select("id,user_id,title,type,amount,category_id,description,frequency,next_run_date,schedule_day,is_active").single();
    if (error) setError(error.message);
    else setRecurringSchedules(current => current.map(item => item.id === schedule.id ? data as RecurringSchedule : item));
    clearFinanceDataCache();
    setBusy(false);
  }
  async function deleteRecurringSchedule(scheduleId: string) {
    if (!window.confirm("Hapus jadwal transaksi rutin ini? Transaksi yang sudah dibuat tidak akan dihapus.")) return;
    setBusy(true); setError(""); clearFinanceDataCache();
    const { error } = await supabase.from("recurring_transactions").delete().eq("id", scheduleId);
    if (error) setError(error.message);
    else { setRecurringSchedules(current => current.filter(item => item.id !== scheduleId)); setMessage("Jadwal rutin dihapus. Transaksi yang sudah tercatat tetap tersimpan."); }
    clearFinanceDataCache();
    setBusy(false);
  }
  async function processRecurringSchedule(schedule: RecurringSchedule) {
    if (!window.confirm("Proses transaksi yang sudah jatuh tempo untuk jadwal " + schedule.title + "? Maksimal 12 periode tertunggak akan diproses.")) return;
    setBusy(true); setError(""); clearFinanceDataCache();
    const { data, error } = await supabase.rpc("process_due_recurring_transaction", { p_recurring_id: schedule.id });
    if (error) setError(error.message);
    else {
      const count = Number(data ?? 0);
      setMessage(count ? count + " transaksi rutin berhasil dibuat." : "Belum ada transaksi yang jatuh tempo.");
      await loadData({ force: true });
    }
    setBusy(false);
  }

  const savingsGoalRows = savingsGoals.map(goal => {
    const saved = goalContributions.filter(item => item.goal_id === goal.id).reduce((sum, item) => sum + Number(item.amount), 0);
    const target = Number(goal.target_amount);
    const percent = target > 0 ? saved / target * 100 : 0;
    const remaining = Math.max(0, target - saved);
    const recent = goalContributions.filter(item => item.goal_id === goal.id && item.contribution_date >= new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10));
    const monthlyAverage = recent.reduce((sum, item) => sum + Number(item.amount), 0) / 3;
    const monthsToGoal = monthlyAverage > 0 ? Math.ceil(remaining / monthlyAverage) : null;
    const estimatedDate = monthsToGoal === null ? null : new Date(new Date().getFullYear(), new Date().getMonth() + monthsToGoal, 1).toLocaleDateString("id-ID", { month: "long", year: "numeric" });
    return { ...goal, saved, percent, remaining, monthsToGoal, estimatedDate };
  });
  const totalSavingsTargets = savingsGoalRows.reduce((sum, goal) => sum + Number(goal.target_amount), 0);
  const totalSavedForGoals = savingsGoalRows.reduce((sum, goal) => sum + goal.saved, 0);

  const visibleTransactions = transactions.filter(tx => {
    const matchesQuery = !query || [tx.description ?? "", categoryMap.get(tx.category_id ?? "") ?? ""].join(" ").toLowerCase().includes(query.toLowerCase());
    const matchesType = filterType === "all" || tx.type === filterType;
    const matchesMonth = filterMonth === "all" || tx.transaction_date.startsWith(filterMonth);
    return matchesQuery && matchesType && matchesMonth;
  });

  function openNew(type: TransactionType = "expense") {
    setEditingId(null);
    setDraft({ ...emptyDraft(), type, category_id: categories.find(c => c.type === type)?.id ?? "" });
    setShowForm(true);
  }
  function openEdit(tx: Transaction) {
    setEditingId(tx.id);
    setDraft({ type: tx.type, amount: String(tx.amount), description: tx.description ?? "", transaction_date: tx.transaction_date, category_id: tx.category_id ?? "" });
    setShowForm(true);
  }
  async function saveTransaction(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const amount = Number(draft.amount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 9999999999999999) {
      setError("Nominal harus lebih besar dari nol dan menggunakan angka yang valid.");
      return;
    }
    if (draft.description.trim().length > 240) {
      setError("Deskripsi maksimal 240 karakter.");
      return;
    }
    setBusy(true); setError(""); clearFinanceDataCache();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { setError("Sesi login berakhir. Silakan masuk kembali."); setBusy(false); return; }
    const payload = {
      user_id: auth.user.id,
      type: draft.type,
      amount,
      description: draft.description.trim() || null,
      transaction_date: draft.transaction_date,
      category_id: draft.category_id || null,
    };
    const result = editingId
      ? await supabase.from("transactions").update(payload).eq("id", editingId).select().single()
      : await supabase.from("transactions").insert(payload).select().single();
    if (result.error) {
      setError(result.error.message || "Transaksi gagal disimpan.");
    } else {
      setTransactions(current => {
        const next = editingId ? current.map(tx => tx.id === editingId ? result.data as Transaction : tx) : [result.data as Transaction, ...current];
        return next.sort((a, b) => b.transaction_date.localeCompare(a.transaction_date));
      });
      setShowForm(false); setEditingId(null); setDraft(emptyDraft());
      setMessage(editingId ? "Transaksi berhasil diperbarui." : "Transaksi berhasil ditambahkan.");
    }
    clearFinanceDataCache();
    setBusy(false);
  }
  async function deleteTransaction(tx: Transaction) {
    if (!window.confirm("Hapus transaksi ini? Tindakan ini tidak dapat dibatalkan.")) return;
    setBusy(true); setError(""); clearFinanceDataCache();
    const { error } = await supabase.from("transactions").delete().eq("id", tx.id);
    if (error) setError(error.message || "Transaksi gagal dihapus.");
    else { setTransactions(current => current.filter(item => item.id !== tx.id)); setMessage("Transaksi berhasil dihapus."); }
    clearFinanceDataCache();
    setBusy(false);
  }
  async function addCategory(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = newCategory.trim();
    if (!name || name.length > 60) { setError("Nama kategori harus 1–60 karakter."); return; }
    setBusy(true); setError(""); clearFinanceDataCache();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { setError("Sesi login berakhir."); setBusy(false); return; }
    const { data, error } = await supabase.from("categories").insert({ user_id: auth.user.id, name, type: newCategoryType }).select("id,user_id,name,type,icon").single();
    if (error) setError(error.message.includes("duplicate") ? "Kategori dengan nama tersebut sudah ada." : error.message);
    else { setCategories(current => [...current, data as Category].sort((a,b) => a.name.localeCompare(b.name))); setNewCategory(""); setMessage("Kategori berhasil ditambahkan."); }
    clearFinanceDataCache();
    setBusy(false);
  }
  async function deleteCategory(category: Category) {
    if (!category.user_id) return;
    if (!window.confirm("Hapus kategori ini? Transaksi lama akan tetap tersimpan tanpa kategori.")) return;
    setBusy(true); setError(""); clearFinanceDataCache();
    const { error } = await supabase.from("categories").delete().eq("id", category.id);
    if (error) setError(error.message);
    else { setCategories(current => current.filter(c => c.id !== category.id)); setTransactions(current => current.map(t => t.category_id === category.id ? { ...t, category_id: null } : t)); setMessage("Kategori berhasil dihapus."); }
    clearFinanceDataCache();
    setBusy(false);
  }
  async function saveOpeningBalance(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = Number(openingInput);
    if (!Number.isFinite(value) || value < 0 || value > 9999999999999999) { setError("Saldo awal harus nol atau lebih."); return; }
    setBusy(true); setError(""); clearFinanceDataCache();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { setError("Sesi login berakhir."); setBusy(false); return; }
    const { error } = await supabase.from("profiles").update({ opening_balance: value }).eq("id", auth.user.id);
    if (error) setError(error.message);
    else { setOpening(value); setShowBalance(false); setMessage("Saldo awal berhasil diperbarui."); }
    clearFinanceDataCache();
    setBusy(false);
  }
  async function signOut() { clearFinanceDataCache(); await supabase.auth.signOut(); window.location.href = "/login"; }

  const field: React.CSSProperties = { width: "100%", padding: 11, border: "1px solid var(--line)", borderRadius: 9, background: "var(--panel)", color: "var(--text)", minWidth: 0 };
  const button: React.CSSProperties = { border: "1px solid var(--line)", borderRadius: 9, padding: "9px 11px", background: "var(--panel)", color: "var(--text)", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 7 };
  const primary: React.CSSProperties = { ...button, background: "var(--green)", color: "white", borderColor: "var(--green)" };

  return <main className={(dark ? "dark " : "") + (privacyMode ? "privacy-mode" : "")} style={{ minHeight: "100vh", background: "var(--bg)", color: "var(--text)" }}>
    <div style={{ maxWidth: 1160, margin: "0 auto", padding: "26px 18px 80px" }}>
      <header className="dashboard-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 28 }}>
        <div className="brand-lockup">
          <div className="brand-mark" style={{ background: "var(--green)", color: "white", padding: 10, borderRadius: 12 }}><Wallet size={23}/></div>
          <div className="brand-copy"><strong style={{ fontSize: 22 }}>FinTrack</strong><div className="brand-greeting muted" title={userName ? `Halo, ${userName} · Keuangan lebih terarah.` : "Keuangan lebih terarah."}>Halo, {userName || "teman"} · Keuangan lebih terarah.</div></div>
        </div>
        <div className="header-actions" style={{ display: "flex", gap: 7 }}>
          <button aria-label="Muat ulang data" onClick={() => void loadData({ force: true })} style={button}><RefreshCw size={17}/></button>
          <button aria-label={privacyMode ? "Tampilkan nominal" : "Samarkan nominal"} aria-pressed={privacyMode} onClick={() => setPrivacyMode(value => !value)} style={button}>{privacyMode ? <EyeOff size={17}/> : <Eye size={17}/>}</button>
          <button aria-label="Kelola kategori" onClick={() => setShowCategories(true)} style={button}><Tags size={17}/><span className="hide-mobile">Kategori</span></button>
          <button aria-label="Saldo awal" onClick={() => setShowBalance(true)} style={button}><Settings2 size={17}/></button>
          <button aria-label="Ganti tema" onClick={() => setDark(!dark)} style={button}>{dark ? <Sun size={17}/> : <Moon size={17}/>}</button>
          <button aria-label="Keluar" onClick={signOut} style={button}><LogOut size={17}/></button>
        </div>
      </header>

      <nav className="fintrack-dock" aria-label="Navigasi utama">
        <Link className={isDashboard ? "active" : ""} href="/"><LayoutDashboard size={16}/><span>Dashboard</span></Link>
        <Link className={routeKey === "transactions" ? "active" : ""} href="/transactions"><Receipt size={16}/><span>Transaksi</span></Link>
        <Link className={routeKey === "budgets" ? "active" : ""} href="/budgets"><ChartNoAxesCombined size={16}/><span>Anggaran</span></Link>
        <Link className={routeKey === "savings" ? "active" : ""} href="/savings"><PiggyBank size={16}/><span>Tabungan</span></Link>
        <Link className={routeKey === "reports" ? "active" : ""} href="/reports"><CalendarClock size={16}/><span>Laporan</span></Link>
      </nav>

      {error && <div role="alert" style={{ background: "color-mix(in srgb, var(--red) 12%, var(--panel))", border: "1px solid var(--red)", borderRadius: 10, padding: 12, marginBottom: 16, fontSize: 13 }}>{error}<button onClick={() => setError("")} aria-label="Tutup" style={{ float: "right", border: 0, background: "transparent", color: "inherit", cursor: "pointer" }}><X size={16}/></button></div>}
      {!isDashboard && <div className="route-heading reveal-on-scroll" data-gsap-reveal><div><span className="eyebrow">FINTRACK / {routeKey.toUpperCase()}</span><h1>{({analytics:"Analitik Keuangan",transactions:"Transaksi",budgets:"Anggaran",savings:"Target & Tabungan",reports:"Laporan Keuangan",recurring:"Transaksi Rutin",insights:"Insight Keuangan",debts:"Utang & Kesehatan Finansial",planning:"Perencanaan Keuangan"}[routeKey] ?? "Keuangan")}</h1><p className="muted">Kelola bagian ini dengan fokus, semua data tetap tersinkron dengan akunmu.</p></div><Link href="/" className="back-dashboard">← Dashboard</Link></div>}
      {isDashboard && (
<motion.section id="overview" className="panel hero-balance" data-motion-card initial={reduceMotion ? false : { opacity: 0, y: 18, scale: 0.985 }} whileInView={reduceMotion ? undefined : { opacity: 1, y: 0, scale: 1 }} viewport={{ once: true, amount: 0.12 }} whileHover={reduceMotion ? undefined : { y: -3, transition: { duration: 0.2 } }} transition={{ duration: 0.55, ease: "easeOut" }} style={{ padding: "22px 24px", marginBottom: 16, background: "var(--panel)" }}>
        <div className="muted" style={{ fontSize: 12, letterSpacing: 1, fontWeight: 700 }}>TOTAL SALDO</div>
        <div className="money-value" style={{ fontSize: "clamp(32px,6vw,48px)", fontWeight: 800, margin: "8px 0" }}>{formatIDR(balance)}</div>
        <div className="muted" style={{ fontSize: 13 }}>Saldo awal {formatIDR(opening)} + pemasukan − pengeluaran</div>
      </motion.section>
)}

      {isDashboard && (
<section className="summary-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 12, marginBottom: 18 }}>
        <Summary title="Total pemasukan" value={income} color="var(--green)" icon={<ArrowDownLeft size={19}/>}/>
        <Summary title="Total pengeluaran" value={expense} color="var(--red)" icon={<ArrowUpRight size={19}/>}/>
        <Summary title="Pemasukan bulan ini" value={monthIncome} color="var(--green)" icon={<CalendarDays size={19}/>}/>
        <Summary title="Pengeluaran bulan ini" value={monthExpense} color="var(--red)" icon={<CalendarDays size={19}/>}/>
      </section>
)}{isDashboard && <>
        <section className="dashboard-quick-actions reveal-on-scroll" data-gsap-reveal aria-label="Aksi cepat">
          <div><span className="eyebrow">AKSI CEPAT</span><h2>Mulai catat transaksi</h2><p className="muted">Catat pemasukan atau pengeluaran tanpa berpindah halaman.</p></div>
          <div className="quick-action-buttons"><button onClick={() => openNew("income")} className="quick-action income"><ArrowDownLeft size={17}/> Pemasukan</button><button onClick={() => openNew("expense")} className="quick-action expense"><ArrowUpRight size={17}/> Pengeluaran</button></div>
        </section>
        <section className="support-hub reveal-on-scroll" data-gsap-reveal>
          <div className="support-heading"><div><span className="eyebrow">RUANG KERJA</span><h2>Fitur pendukung</h2><p className="muted">Buka alat keuangan sesuai kebutuhanmu.</p></div><span className="support-count">08 TOOLS</span></div>
          <div className="support-grid" data-gsap-stagger>
            <Link href="/recurring"><span className="support-icon"><RefreshCw size={17}/></span><span><strong>Transaksi rutin</strong><small>Jadwal berulang</small></span><span className="support-arrow">↗</span></Link>
            <Link href="/insights"><span className="support-icon"><TrendingUp size={17}/></span><span><strong>Insight cerdas</strong><small>Pola & rekomendasi</small></span><span className="support-arrow">↗</span></Link>
            <Link href="/planning"><span className="support-icon"><CalendarDays size={17}/></span><span><strong>Perencanaan</strong><small>Forecast & tabungan</small></span><span className="support-arrow">↗</span></Link>
            <Link href="/debts"><span className="support-icon"><Wallet size={17}/></span><span><strong>Utang & kesehatan</strong><small>Financial health</small></span><span className="support-arrow">↗</span></Link>
            <Link href="/analytics"><span className="support-icon"><ChartNoAxesCombined size={17}/></span><span><strong>Analitik</strong><small>Grafik keuangan</small></span><span className="support-arrow">↗</span></Link>
            <button type="button" onClick={() => setShowCategories(true)}><span className="support-icon"><Tags size={17}/></span><span><strong>Kategori</strong><small>Atur kategori transaksi</small></span><span className="support-arrow">↗</span></button>
            <button type="button" onClick={() => setShowBalance(true)}><span className="support-icon"><Settings2 size={17}/></span><span><strong>Saldo awal</strong><small>Atur saldo pembuka</small></span><span className="support-arrow">↗</span></button>
            <Link href="/reports"><span className="support-icon"><Download size={17}/></span><span><strong>Ekspor data</strong><small>CSV & PDF</small></span><span className="support-arrow">↗</span></Link>
          </div>
        </section>
        <section className="panel recent-transactions reveal-on-scroll" data-gsap-reveal>
          <div className="recent-heading"><div><span className="eyebrow">AKTIVITAS TERBARU</span><h2>Transaksi terakhir</h2></div><Link href="/transactions">Lihat semua <span>↗</span></Link></div>
          {transactions.slice(0,5).length ? transactions.slice(0,5).map(tx => <div className="recent-row" key={tx.id}><div><strong>{tx.description || (tx.type === "income" ? "Pemasukan" : "Pengeluaran")}</strong><small>{tx.transaction_date} · {categoryMap.get(tx.category_id ?? "") ?? "Tanpa kategori"}</small></div><strong className={tx.type === "income" ? "income-text" : "expense-text"}>{tx.type === "income" ? "+" : "−"} {formatIDR(Number(tx.amount))}</strong></div>) : <p className="muted">Belum ada transaksi. Catat transaksi pertamamu di atas.</p>}
        </section>
      </>}

      {(isDashboard || routeKey === "analytics") && (
<section id="analytics" className="panel section-card reveal-on-scroll analytics-shell" data-gsap-reveal style={{ padding: 19, marginBottom: 16 }}>
        <div className="analytics-heading" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 16 }}>
          <div><h2 style={{ margin: 0, fontSize: 19 }}>Analisis keuangan</h2><p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>Tren enam bulan terakhir · berdasarkan transaksi yang tercatat</p></div>
          <button onClick={exportTransactions} style={button}><Download size={16}/> Ekspor CSV</button>
        </div>
        <div className="analytics-kpis" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(145px,1fr))", gap: 10, marginBottom: 18 }}>
          <div style={{ background: "var(--bg)", borderRadius: 11, padding: 13 }}><div className="muted" style={{ fontSize: 12 }}>Arus kas bulan ini</div><strong style={{ display: "block", marginTop: 6, fontSize: 18, color: monthIncome - monthExpense >= 0 ? "var(--green)" : "var(--red)" }}>{formatIDR(monthIncome - monthExpense)}</strong></div>
          <div style={{ background: "var(--bg)", borderRadius: 11, padding: 13 }}><div className="muted" style={{ fontSize: 12 }}>Rasio pengeluaran</div><strong style={{ display: "block", marginTop: 6, fontSize: 18 }}>{monthIncome > 0 ? Math.round(monthExpense / monthIncome * 100) + "%" : "—"}</strong></div>
          <div style={{ background: "var(--bg)", borderRadius: 11, padding: 13 }}><div className="muted" style={{ fontSize: 12 }}>Perubahan pengeluaran</div><strong style={{ display: "block", marginTop: 6, fontSize: 18, color: expenseChange === null ? "var(--text)" : expenseChange > 0 ? "var(--red)" : "var(--green)" }}>{expenseChange === null ? "—" : `${expenseChange > 0 ? "+" : ""}${expenseChange.toFixed(1)}%`}</strong><span className="muted" style={{ display: "block", fontSize: 11, lineHeight: 1.5, marginTop: 5 }}>{expenseChangeMessage ?? "dibanding bulan lalu"}</span></div>
        </div>
        <div className="analytics-bento" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,330px),1fr))", gap: 18 }}>
          <MotionCard className="bento-chart bento-chart-primary"><h3 style={{ fontSize: 14, margin: "0 0 12px" }}>Pemasukan vs pengeluaran</h3>{analyticsMonths.some(item => item.income > 0 || item.expense > 0) ? <div style={{ height: 260, width: "100%" }}><ResponsiveContainer width="100%" height="100%"><BarChart data={analyticsMonths} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" stroke="var(--line)"/><XAxis dataKey="month" tick={{ fill: "var(--muted)", fontSize: 11 }}/><YAxis tick={{ fill: "var(--muted)", fontSize: 10 }} tickFormatter={v => v >= 1000000 ? `${(v/1000000).toFixed(0)}jt` : v >= 1000 ? `${(v/1000).toFixed(0)}rb` : String(v)} width={48}/><Tooltip labelFormatter={label => `Bulan: ${label}`} formatter={(value) => formatIDR(Number(value))}/><Legend/><Bar dataKey="income" name="Pemasukan" fill="#16834b" radius={[4,4,0,0]}/><Bar dataKey="expense" name="Pengeluaran" fill="#d34b4b" radius={[4,4,0,0]}/></BarChart></ResponsiveContainer></div> : <div className="chart-empty-state"><TrendingUp size={25}/><strong>Belum ada riwayat transaksi</strong><span>Grafik akan menampilkan tren setelah transaksi pemasukan atau pengeluaran dicatat.</span></div>}</MotionCard>
          <MotionCard className="bento-chart bento-chart-secondary"><h3 style={{ fontSize: 14, margin: "0 0 12px" }}>Pengeluaran per kategori · bulan ini</h3>{expenseByCategory.length ? <div style={{ height: 260, width: "100%" }}><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={expenseByCategory} dataKey="amount" nameKey="name" cx="50%" cy="50%" outerRadius={86} innerRadius={42} paddingAngle={2}>{expenseByCategory.map((entry, index) => <Cell key={entry.name} fill={["#16834b","#e2a23a","#4285d4","#a56bd6","#d34b4b","#2e9c9c","#87938a"][index % 7]}/>)}</Pie><Tooltip labelFormatter={label => String(label)} formatter={(value) => formatIDR(Number(value))}/><Legend verticalAlign="bottom" height={42} wrapperStyle={{ fontSize: 11 }}/></PieChart></ResponsiveContainer></div> : <div className="muted" style={{ height: 260, display: "grid", placeItems: "center", textAlign: "center", fontSize: 13 }}>Belum ada pengeluaran tercatat pada bulan ini.</div>}</MotionCard>
        </div>
        {expenseChange !== null && <p className="muted" style={{ fontSize: 12, margin: "12px 0 0" }}><TrendingUp size={14} style={{ display: "inline", verticalAlign: "middle", marginRight: 5 }}/>{expenseChange > 0 ? "Pengeluaran bulan ini meningkat" : expenseChange < 0 ? "Pengeluaran bulan ini menurun" : "Pengeluaran bulan ini sama"} {Math.abs(expenseChange).toFixed(1)}% dibanding bulan sebelumnya.</p>}
      </section>
)}

            {routeKey === "reports" && (
<section id="reports" className="panel section-card reveal-on-scroll compact-finance-panel budget-page" data-gsap-reveal style={{ padding: 19, marginBottom: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 15 }}>
          <div><h2 style={{ margin: 0, fontSize: 19 }}>Financial Reports & Export</h2><p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>Laporan pemasukan, pengeluaran, arus kas, dan kategori untuk periode pilihan.</p></div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <select aria-label="Periode laporan" value={reportMode} onChange={e => setReportMode(e.target.value as "month" | "year")} style={field}><option value="month">Bulanan</option><option value="year">Tahunan</option></select>
            <input aria-label="Pilih periode laporan" type={reportMode === "month" ? "month" : "number"} min={reportMode === "year" ? "2000" : undefined} max={reportMode === "year" ? "2100" : undefined} value={reportMode === "month" ? reportPeriod : reportYear} onChange={e => setReportPeriod(reportMode === "month" ? e.target.value : e.target.value + "-01")} style={{ ...field, width: reportMode === "month" ? 155 : 110 }}/>
          </div>
        </div>
        <div style={{ fontSize: 13, fontWeight: 650, marginBottom: 10 }}>Periode: {reportLabel} · {reportTransactions.length} transaksi</div>
        <div className="monthly-digest" style={{ border: "1px solid var(--line)", borderRadius: 14, padding: 14, marginBottom: 15, background: "var(--surface-subtle)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}><TrendingUp size={16}/><strong style={{ fontSize: 14 }}>Ringkasan keuangan {reportLabel}</strong></div>
          <p style={{ fontSize: 13, lineHeight: 1.6, margin: 0 }}>
            {reportTransactions.length === 0
              ? "Belum ada transaksi pada periode ini. Catat pemasukan dan pengeluaran untuk membuat ringkasan keuangan."
              : reportNet > 0
                ? `Arus kas periode ini positif sebesar ${formatIDR(reportNet)} dari ${reportTransactions.length} transaksi. Pemasukan lebih besar daripada pengeluaran.`
                : reportNet < 0
                  ? `Arus kas periode ini negatif sebesar ${formatIDR(Math.abs(reportNet))}. Evaluasi pengeluaran dan periksa pos yang dapat disesuaikan.`
                  : `Arus kas periode ini seimbang dari ${reportTransactions.length} transaksi. Pastikan kebutuhan dan target tabungan tetap terencana.`}
            {reportIncome > 0 ? ` Rasio pengeluaran terhadap pemasukan ${(reportExpense / reportIncome * 100).toFixed(1)}%.` : reportExpense > 0 ? " Belum ada pemasukan tercatat sebagai pembanding." : ""}
          </p>
          <div className="muted" style={{ fontSize: 11, marginTop: 7 }}>Ringkasan otomatis berdasarkan transaksi periode terpilih; bukan nasihat keuangan.</div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 10, marginBottom: 15 }}>
          <div style={{ background: "var(--bg)", borderRadius: 10, padding: 13 }}><div className="muted" style={{ fontSize: 12 }}>Total pemasukan</div><strong style={{ display: "block", marginTop: 6, color: "var(--green)" }}>{formatIDR(reportIncome)}</strong></div>
          <div style={{ background: "var(--bg)", borderRadius: 10, padding: 13 }}><div className="muted" style={{ fontSize: 12 }}>Total pengeluaran</div><strong style={{ display: "block", marginTop: 6, color: "var(--red)" }}>{formatIDR(reportExpense)}</strong></div>
          <div style={{ background: "var(--bg)", borderRadius: 10, padding: 13 }}><div className="muted" style={{ fontSize: 12 }}>Arus kas bersih</div><strong style={{ display: "block", marginTop: 6, color: reportNet >= 0 ? "var(--green)" : "var(--red)" }}>{formatIDR(reportNet)}</strong></div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 16 }}>
          <div><h3 style={{ fontSize: 14, margin: "0 0 8px" }}>Pengeluaran per kategori</h3>{reportCategoryRows.length ? reportCategoryRows.map(item => <div key={item.name} style={{ display: "flex", justifyContent: "space-between", gap: 8, borderBottom: "1px solid var(--line)", padding: "8px 0", fontSize: 13 }}><span>{item.name}</span><strong>{formatIDR(item.amount)}</strong></div>) : <p className="muted" style={{ fontSize: 13 }}>Belum ada pengeluaran pada periode ini.</p>}</div>
          <div><h3 style={{ fontSize: 14, margin: "0 0 8px" }}>Ringkasan periode</h3><div className="muted" style={{ fontSize: 13, lineHeight: 1.9 }}>Rasio pengeluaran terhadap pemasukan: <strong style={{ color: "var(--text)" }}>{reportIncome > 0 ? (reportExpense / reportIncome * 100).toFixed(1) + "%" : "—"}</strong><br/>Rata-rata transaksi: <strong style={{ color: "var(--text)" }}>{reportTransactions.length ? formatIDR((reportIncome + reportExpense) / reportTransactions.length) : "—"}</strong><br/>Kategori pengeluaran: <strong style={{ color: "var(--text)" }}>{reportCategoryRows.length}</strong></div></div>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 16 }}>
          <button type="button" onClick={exportFinancialReport} style={primary}><Download size={15}/> Ekspor CSV / Excel</button>
          <button type="button" onClick={printFinancialReport} style={button}>Cetak / Simpan PDF</button>
        </div>
        <p className="muted" style={{ fontSize: 11, margin: "10px 0 0" }}>CSV dapat dibuka di Microsoft Excel atau Google Sheets. Untuk PDF, pilih “Save as PDF” pada dialog cetak browser.</p>
      </section>
)}

{routeKey === "recurring" && (
<section id="recurring" className="panel section-card reveal-on-scroll" data-gsap-reveal style={{ padding: 19, marginBottom: 16 }}>
        <div style={{ marginBottom: 15 }}><h2 style={{ margin: 0, fontSize: 19 }}>Recurring Transactions</h2><p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>Atur transaksi harian, mingguan, atau bulanan. Jadwal diproses saat kamu menekan tombol, sehingga tidak ada transaksi otomatis tanpa konfirmasi.</p></div>
        <form onSubmit={createRecurringSchedule} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(145px,1fr))", gap: 8, marginBottom: 16 }}>
          <input aria-label="Nama jadwal rutin" required maxLength={100} placeholder="Nama jadwal (contoh: Gaji)" value={recurringTitle} onChange={e=>setRecurringTitle(e.target.value)} style={field}/>
          <select aria-label="Jenis transaksi rutin" value={recurringType} onChange={e=>{setRecurringType(e.target.value as TransactionType);setRecurringCategory("");}} style={field}><option value="expense">Pengeluaran</option><option value="income">Pemasukan</option></select>
          <input aria-label="Nominal transaksi rutin" required type="number" min="1" step="1" placeholder="Nominal (Rp)" value={recurringAmount} onChange={e=>setRecurringAmount(e.target.value)} style={field}/>
          <select aria-label="Kategori transaksi rutin" value={recurringCategory} onChange={e=>setRecurringCategory(e.target.value)} style={field}><option value="">Tanpa kategori</option>{categories.filter(c=>c.type===recurringType).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <select aria-label="Frekuensi jadwal" value={recurringFrequency} onChange={e=>setRecurringFrequency(e.target.value as typeof recurringFrequency)} style={field}><option value="daily">Harian</option><option value="weekly">Mingguan</option><option value="monthly">Bulanan</option></select>
          <input aria-label="Tanggal mulai jadwal" type="date" required min={todayLocal()} value={recurringDate} onChange={e=>setRecurringDate(e.target.value)} style={field}/>
          <input aria-label="Deskripsi transaksi rutin" maxLength={240} placeholder="Deskripsi (opsional)" value={recurringDescription} onChange={e=>setRecurringDescription(e.target.value)} style={field}/>
          <button type="submit" disabled={busy} style={primary}><Plus size={15}/> Buat jadwal</button>
        </form>
        {recurringSchedules.length ? <div style={{ display: "grid", gap: 10 }}>{recurringSchedules.map(schedule=>{
          const due = schedule.is_active && schedule.next_run_date <= todayLocal();
          return <motion.article key={schedule.id} initial={reduceMotion ? false : { opacity: 0, y: 16, scale: 0.985 }} whileInView={reduceMotion ? undefined : { opacity: 1, y: 0, scale: 1 }} viewport={{ once: true, amount: 0.14 }} whileHover={reduceMotion ? undefined : { y: -3, scale: 1.006, transition: { duration: 0.18 } }} transition={{ duration: 0.44, ease: "easeOut" }} data-motion-card style={{ border: "1px solid var(--line)", borderRadius: 10, padding: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", gap: 10, flexWrap: "wrap" }}>
              <div><strong>{schedule.title}</strong><div className="muted" style={{ fontSize: 12, marginTop: 3 }}>{schedule.type==="income"?"Pemasukan":"Pengeluaran"} · {schedule.frequency==="daily"?"Harian":schedule.frequency==="weekly"?"Mingguan":"Bulanan"} · Berikutnya {schedule.next_run_date}</div><strong style={{ display: "block", marginTop: 5, color: schedule.type==="income"?"var(--green)":"var(--red)" }}>{formatIDR(Number(schedule.amount))}</strong></div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {due && <button disabled={busy} onClick={()=>void processRecurringSchedule(schedule)} style={primary}>Proses jatuh tempo</button>}
                <button disabled={busy} onClick={()=>void toggleRecurringSchedule(schedule)} style={button}>{schedule.is_active?"Nonaktifkan":"Aktifkan"}</button>
                <button disabled={busy} onClick={()=>void deleteRecurringSchedule(schedule.id)} aria-label={"Hapus jadwal "+schedule.title} style={{...button,color:"var(--red)"}}><Trash2 size={14}/></button>
              </div>
            </div>
            <div style={{ marginTop: 8 }}><span className="muted" style={{ fontSize: 12 }}>{schedule.is_active ? due ? "Jadwal sudah jatuh tempo." : "Jadwal aktif." : "Jadwal dinonaktifkan."} Kategori: {categoryMap.get(schedule.category_id ?? "") ?? "Tanpa kategori"}</span></div>
          </motion.article>;
        })}</div> : <div className="muted" style={{ textAlign: "center", padding: 20, fontSize: 13 }}>Belum ada jadwal transaksi rutin.</div>}
      </section>
)}

      {routeKey === "savings" && (
<section id="goals" className="panel section-card reveal-on-scroll compact-finance-panel savings-page" data-gsap-reveal style={{ padding: 19, marginBottom: 16 }}>
        <div style={{ marginBottom: 15 }}><h2 style={{ margin: 0, fontSize: 19 }}>Target Keuangan & Tabungan</h2><p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>Buat target tabungan dan catat setiap setoran untuk memantau progresnya.</p></div>
        <div className="finance-stat-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 mb-3">
          <FinanceStatCard label="Total target" value={formatIDR(totalSavingsTargets)} />
          <FinanceStatCard label="Total terkumpul" value={formatIDR(totalSavedForGoals)} tone="positive" />
          <FinanceStatCard label="Jumlah target" value={`${savingsGoals.length} target`} />
        </div>
        <form onSubmit={createSavingsGoal} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(145px,1fr))", gap: 8, marginBottom: 16 }}>
          <input className="finance-control" aria-label="Nama target tabungan" required maxLength={100} placeholder="Contoh: Dana darurat" value={goalTitle} onChange={e => setGoalTitle(e.target.value)} style={field}/>
          <input className="finance-control" aria-label="Nominal target tabungan" required type="number" min="1" step="1" placeholder="Target (Rp)" value={goalTarget} onChange={e => setGoalTarget(e.target.value)} style={field}/>
          <input className="finance-control" aria-label="Tanggal target tabungan" type="date" min={todayLocal()} value={goalDate} onChange={e => setGoalDate(e.target.value)} style={field}/>
          <button disabled={busy} type="submit" style={primary}><Plus size={16}/> Buat target</button>
        </form>
        {savingsGoalRows.length ? <div style={{ display: "grid", gap: 12 }}>{savingsGoalRows.map(goal => {
          const achieved = goal.percent >= 100;
          return <motion.article key={goal.id} initial={reduceMotion ? false : { opacity: 0, y: 16, scale: 0.985 }} whileInView={reduceMotion ? undefined : { opacity: 1, y: 0, scale: 1 }} viewport={{ once: true, amount: 0.14 }} whileHover={reduceMotion ? undefined : { y: -3, scale: 1.006, transition: { duration: 0.18 } }} transition={{ duration: 0.44, ease: "easeOut" }} data-motion-card style={{ border: "1px solid var(--line)", borderRadius: 11, padding: 13 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", gap: 10 }}><div><strong style={{ fontSize: 15 }}>{goal.title}</strong><div className="muted" style={{ fontSize: 12, marginTop: 3 }}>{formatIDR(goal.saved)} dari {formatIDR(Number(goal.target_amount))}</div></div><div style={{ display: "flex", alignItems: "center", gap: 8 }}><strong style={{ color: achieved ? "var(--green)" : "var(--text)", fontSize: 14 }}>{goal.percent.toFixed(1)}%</strong><button type="button" disabled={busy} onClick={() => void deleteSavingsGoal(goal.id)} aria-label={"Hapus target " + goal.title} style={{ ...button, padding: 6, color: "var(--red)" }}><Trash2 size={14}/></button></div></div>
            <div style={{ height: 10, background: "var(--line)", borderRadius: 20, overflow: "hidden", marginTop: 11 }}><div style={{ width: Math.min(100, goal.percent) + "%", height: "100%", background: "var(--green)", borderRadius: 20 }}/></div>
            <div className="muted" style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", fontSize: 12, marginTop: 7 }}><span>{achieved ? "Target tercapai! Selamat 🎉" : "Sisa " + formatIDR(goal.remaining)}</span><span>{goal.target_date ? "Target tanggal " + goal.target_date : "Tanpa batas tanggal"}</span></div>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 12 }}><input aria-label={"Nominal setoran untuk " + goal.title} type="number" min="1" step="1" placeholder="Setoran (Rp)" value={contributionInputs[goal.id] ?? ""} onChange={e => setContributionInputs(current => ({ ...current, [goal.id]: e.target.value }))} style={{ ...field, flex: "1 1 150px" }}/><button type="button" disabled={busy} onClick={() => void addGoalContribution(goal.id)} style={primary}><Plus size={15}/> Catat setoran</button></div>
            <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>{goal.monthsToGoal === null ? "Tambahkan setoran untuk menghitung estimasi waktu pencapaian." : "Estimasi tercapai " + goal.estimatedDate + " berdasarkan rata-rata setoran 90 hari terakhir."}</div>
            {goalContributions.filter(item => item.goal_id === goal.id).slice(0, 3).length > 0 && <div style={{ borderTop: "1px solid var(--line)", marginTop: 10, paddingTop: 9 }}><div style={{ fontSize: 12, fontWeight: 650, marginBottom: 5 }}>Setoran terbaru</div>{goalContributions.filter(item => item.goal_id === goal.id).slice(0, 3).map(item => <div key={item.id} className="muted" style={{ display: "flex", justifyContent: "space-between", fontSize: 12, padding: "3px 0" }}><span>{item.contribution_date}</span><strong style={{ color: "var(--green)" }}>{formatIDR(Number(item.amount))}</strong></div>)}</div>}
          </motion.article>;
        })}</div> : <div className="muted" style={{ textAlign: "center", padding: 22, fontSize: 13 }}>Belum ada target tabungan. Buat target pertamamu di atas.</div>}
      </section>
)}

      {routeKey === "insights" && (
<section id="insights" className="panel section-card reveal-on-scroll" data-gsap-reveal style={{ padding: 19, marginBottom: 16 }}>
        <div style={{ marginBottom: 15 }}>
          <h2 style={{ margin: 0, fontSize: 19 }}>Insight Keuangan Cerdas</h2>
          <p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>Ringkasan otomatis dan proyeksi sederhana berdasarkan transaksi bulan berjalan.</p>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 10, marginBottom: 15 }}>
          <div style={{ background: "var(--bg)", borderRadius: 10, padding: 13 }}>
            <div className="muted" style={{ fontSize: 12 }}>Kategori pengeluaran terbesar</div>
            <strong style={{ display: "block", marginTop: 6, fontSize: 16 }}>{smartInsights.topCategory?.name ?? "Belum ada data"}</strong>
            <span className="muted" style={{ fontSize: 12 }}>{smartInsights.topCategory ? formatIDR(smartInsights.topCategory.amount) : "Catat pengeluaran untuk melihat analisis"}</span>
          </div>
          <div style={{ background: "var(--bg)", borderRadius: 10, padding: 13 }}>
            <div className="muted" style={{ fontSize: 12 }}>Tingkat tabungan bulan ini</div>
            <strong style={{ display: "block", marginTop: 6, fontSize: 19, color: smartInsights.savingsRate === null ? "var(--text)" : smartInsights.savingsRate >= 20 ? "var(--green)" : smartInsights.savingsRate >= 0 ? "#d49a24" : "var(--red)" }}>{smartInsights.savingsRate === null ? "Belum tersedia" : smartInsights.savingsRate.toFixed(1) + "%"}</strong>
            <span className="muted" style={{ fontSize: 12 }}>Dari pemasukan dikurangi pengeluaran</span>
          </div>
          <div style={{ background: "var(--bg)", borderRadius: 10, padding: 13 }}>
            <div className="muted" style={{ fontSize: 12 }}>Rata-rata pengeluaran harian</div>
            <strong style={{ display: "block", marginTop: 6, fontSize: 19 }}>{formatIDR(smartInsights.dailyExpense)}</strong>
            <span className="muted" style={{ fontSize: 12 }}>Selama {smartInsights.elapsedDays} hari bulan ini</span>
          </div>
          <div style={{ background: "var(--bg)", borderRadius: 10, padding: 13 }}>
            <div className="muted" style={{ fontSize: 12 }}>Estimasi pengeluaran akhir bulan</div>
            <strong style={{ display: "block", marginTop: 6, fontSize: 19 }}>{formatIDR(smartInsights.projectedExpense)}</strong>
            <span className="muted" style={{ fontSize: 12 }}>Jika laju harian saat ini berlanjut</span>
          </div>
          <div style={{ background: "var(--bg)", borderRadius: 10, padding: 13 }}>
            <div className="muted" style={{ fontSize: 12 }}>Proyeksi saldo akhir bulan</div>
            <strong style={{ display: "block", marginTop: 6, fontSize: 19, color: smartInsights.projectedBalance < 0 ? "var(--red)" : "var(--green)" }}>{formatIDR(smartInsights.projectedBalance)}</strong>
            <span className="muted" style={{ fontSize: 12 }}>Perkiraan, bukan saldo aktual</span>
          </div>
        </div>
        <div style={{ border: "1px solid var(--line)", borderRadius: 11, padding: 13 }}>
          <strong style={{ fontSize: 14 }}>Ringkasan & rekomendasi</strong>
          <div style={{ display: "grid", gap: 9, marginTop: 10, fontSize: 13 }}>
            {monthIncome === 0 && monthExpense === 0 && <p className="muted" style={{ margin: 0 }}>Belum ada transaksi bulan ini. Mulai catat pemasukan dan pengeluaran agar FinTrack dapat menyusun insight.</p>}
            {monthIncome > 0 && smartInsights.savingsRate !== null && <p style={{ margin: 0 }}>{smartInsights.savingsRate >= 20 ? "Bagus! Tingkat tabunganmu sudah mencapai minimal 20% dari pemasukan." : smartInsights.savingsRate >= 0 ? "Coba tingkatkan porsi tabungan secara bertahap; saat ini masih di bawah 20% pemasukan." : "Pengeluaran sudah melebihi pemasukan bulan ini. Tinjau kembali pengeluaran non-esensial."}</p>}
            {smartInsights.topCategory && <p style={{ margin: 0 }}>Prioritaskan evaluasi kategori <strong>{smartInsights.topCategory.name}</strong>, karena menjadi pengeluaran terbesar bulan ini ({formatIDR(smartInsights.topCategory.amount)}).</p>}
            {smartInsights.anomalies.map(item => <p key={item.name} style={{ margin: 0, color: "var(--red)" }}>Pengeluaran kategori <strong>{item.name}</strong> saat ini {item.increase.toFixed(0)}% di atas rata-rata tiga bulan sebelumnya ({formatIDR(item.average)} per bulan). Periksa apakah ada kebutuhan tidak rutin.</p>)}
            {smartInsights.remainingDays > 0 && <p className="muted" style={{ margin: 0 }}>Masih ada {smartInsights.remainingDays} hari dalam bulan ini. Proyeksi mengasumsikan pola pemasukan dan pengeluaran harian tetap sama.</p>}
          </div>
        </div>
      </section>
)}

            {routeKey === "debts" && (
<section id="debts" className="panel section-card reveal-on-scroll" data-gsap-reveal style={{ padding: 19, marginBottom: 16 }}>
        <div style={{ marginBottom: 14 }}><h2 style={{ margin: 0, fontSize: 19 }}>Advanced Personal Finance</h2><p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>Financial health, dana darurat, pola belanja, dan pengelolaan utang.</p></div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 10, marginBottom: 15 }}>
          <div style={{ background: "var(--bg)", borderRadius: 10, padding: 13 }}><div className="muted" style={{ fontSize: 12 }}>Financial Health Score</div><strong style={{ display: "block", fontSize: 25, marginTop: 5 }}>{financialHealthScore === null ? "—" : Math.round(financialHealthScore) + "/100"}</strong><span className="muted" style={{ fontSize: 11 }}>{financialHealthScore === null ? "Butuh riwayat transaksi" : financialHealthScore >= 80 ? "Kondisi terukur: kuat" : financialHealthScore >= 60 ? "Cukup sehat, masih bisa ditingkatkan" : "Perlu perhatian pada arus kas dan cadangan"}</span></div>
          <div style={{ background: "var(--bg)", borderRadius: 10, padding: 13 }}><div className="muted" style={{ fontSize: 12 }}>Total sisa utang aktif</div><strong style={{ display: "block", fontSize: 18, marginTop: 7, color: totalOutstandingDebt > 0 ? "var(--red)" : "var(--green)" }}>{formatIDR(totalOutstandingDebt)}</strong></div>
          <div style={{ background: "var(--bg)", borderRadius: 10, padding: 13 }}><div className="muted" style={{ fontSize: 12 }}>Rasio cicilan / pemasukan</div><strong style={{ display: "block", fontSize: 18, marginTop: 7 }}>{debtToIncome === null ? "—" : debtToIncome.toFixed(1) + "%"}</strong></div>
        </div>
        <div style={{ border: "1px solid var(--line)", borderRadius: 11, padding: 13, marginBottom: 13 }}>
          <strong style={{ fontSize: 14 }}>Emergency Fund Planner</strong>
          <p className="muted" style={{ fontSize: 12, margin: "4px 0 10px" }}>Target ilustratif enam bulan pengeluaran rata-rata dari tiga bulan sebelumnya.</p>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, gap: 8 }}><span>Saldo saat ini</span><strong>{formatIDR(Math.max(0,balance))}</strong></div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, gap: 8, marginTop: 4 }}><span>Target dana darurat</span><strong>{formatIDR(emergencyFundTarget)}</strong></div>
          <div style={{ height: 9, background: "var(--line)", borderRadius: 20, overflow: "hidden", marginTop: 10 }}><div style={{ width: emergencyFundProgress + "%", height: "100%", background: "var(--green)" }}/></div>
          <div className="muted" style={{ fontSize: 11, marginTop: 5 }}>{emergencyFundTarget > 0 ? emergencyFundProgress.toFixed(1) + "% dari target · Kekurangan " + formatIDR(Math.max(0, emergencyFundTarget - Math.max(0,balance))) : "Catat pengeluaran historis untuk menghitung target dana darurat."}</div>
        </div>
        <div style={{ border: "1px solid var(--line)", borderRadius: 11, padding: 13, marginBottom: 13 }}>
          <strong style={{ fontSize: 14 }}>Pola Pengeluaran per Kategori</strong>
          <p className="muted" style={{ fontSize: 12, margin: "4px 0 8px" }}>Dibandingkan dengan bulan kalender sebelumnya.</p>
          {spendingPattern.length ? spendingPattern.map(item => <div key={item.name} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "9px 0", borderBottom: "1px solid var(--line)", fontSize: 13 }}>
            <div style={{ minWidth: 0 }}><strong style={{ display: "block", fontSize: 13 }}>{item.name}</strong><span className="muted" style={{ fontSize: 11 }}>{item.change === null ? (item.previous === 0 ? "Belum ada pengeluaran bulan lalu" : "Belum ada pembanding") : `${item.change > 0 ? "+" : ""}${item.change.toFixed(1)}% dibanding bulan lalu`}</span></div>
            <div style={{ textAlign: "right", flexShrink: 0 }}><strong>{formatIDR(item.current)}</strong>{item.previous > 0 && <span className="muted" style={{ display: "block", fontSize: 10 }}>Sebelumnya {formatIDR(item.previous)}</span>}</div>
          </div>) : <p className="muted" style={{ fontSize: 12 }}>Belum ada pengeluaran bulan ini.</p>}
        </div>
        <div style={{ border: "1px solid var(--line)", borderRadius: 11, padding: 13 }}>
          <strong style={{ fontSize: 14 }}>Debt & Installment Tracker</strong>
          <p className="muted" style={{ fontSize: 12, margin: "4px 0 10px" }}>Catat kewajiban dan perbarui sisa utang secara manual setelah pembayaran.</p>
          <form onSubmit={createDebt} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(145px,1fr))", gap: 8, marginBottom: 13 }}>
            <input required maxLength={100} aria-label="Nama kreditur" placeholder="Kreditur / penyedia" value={debtCreditor} onChange={e => setDebtCreditor(e.target.value)} style={field}/>
            <select aria-label="Jenis utang" value={debtType} onChange={e => setDebtType(e.target.value as Debt["debt_type"])} style={field}><option value="other">Lainnya</option><option value="credit_card">Kartu kredit</option><option value="personal_loan">Pinjaman pribadi</option><option value="mortgage">KPR</option><option value="vehicle">Kendaraan</option><option value="paylater">Paylater</option></select>
            <input required type="number" min="1" step="1" aria-label="Pokok awal" placeholder="Pokok awal (Rp)" value={debtPrincipal} onChange={e => setDebtPrincipal(e.target.value)} style={field}/>
            <input required type="number" min="0" step="1" aria-label="Sisa utang" placeholder="Sisa utang (Rp)" value={debtOutstanding} onChange={e => setDebtOutstanding(e.target.value)} style={field}/>
            <input type="number" min="0" step="1" aria-label="Cicilan bulanan" placeholder="Cicilan / bulan (Rp)" value={debtPayment} onChange={e => setDebtPayment(e.target.value)} style={field}/>
            <input type="number" min="0" max="100" step="0.001" aria-label="Bunga tahunan" placeholder="Bunga (%)" value={debtRate} onChange={e => setDebtRate(e.target.value)} style={field}/>
            <input type="date" aria-label="Tanggal jatuh tempo" value={debtDueDate} onChange={e => setDebtDueDate(e.target.value)} style={field}/>
            <input maxLength={500} aria-label="Catatan utang" placeholder="Catatan (opsional)" value={debtNotes} onChange={e => setDebtNotes(e.target.value)} style={field}/>
            <button disabled={busy} type="submit" style={primary}><Plus size={15}/> Simpan utang</button>
          </form>
          {debts.length ? <div style={{ display: "grid", gap: 8 }}>{debts.map(item => <motion.div key={item.id} initial={reduceMotion ? false : { opacity: 0, y: 16, scale: 0.985 }} whileInView={reduceMotion ? undefined : { opacity: 1, y: 0, scale: 1 }} viewport={{ once: true, amount: 0.14 }} whileHover={reduceMotion ? undefined : { y: -3, scale: 1.006, transition: { duration: 0.18 } }} transition={{ duration: 0.44, ease: "easeOut" }} data-motion-card style={{ border: "1px solid var(--line)", borderRadius: 9, padding: 11 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "start" }}><div><strong style={{ fontSize: 13 }}>{item.creditor}</strong><div className="muted" style={{ fontSize: 11 }}>{({credit_card:"Kartu kredit",personal_loan:"Pinjaman pribadi",mortgage:"KPR",vehicle:"Kendaraan",paylater:"Paylater",other:"Lainnya"})[item.debt_type]} · {item.status === "paid" ? "Lunas" : "Aktif"}</div></div><strong style={{ color: item.status === "paid" ? "var(--green)" : "var(--red)", whiteSpace: "nowrap" }}>{formatIDR(Number(item.outstanding_amount))}</strong></div>
            <div className="muted" style={{ fontSize: 11, marginTop: 5 }}>Cicilan: {formatIDR(Number(item.monthly_payment))}/bulan · Bunga: {Number(item.interest_rate)}%{item.due_date ? " · Jatuh tempo: " + item.due_date : ""}</div>
            <div style={{ display: "flex", gap: 7, marginTop: 8 }}><button disabled={busy} onClick={() => void updateDebtBalance(item)} style={{ ...button, padding: "6px 9px", fontSize: 11 }}>Perbarui sisa utang</button><button disabled={busy} onClick={() => void deleteDebt(item)} style={{ ...button, padding: "6px 9px", fontSize: 11, color: "var(--red)" }}>Hapus</button></div>
          </motion.div>)}</div> : <p className="muted" style={{ fontSize: 12, textAlign: "center" }}>Belum ada catatan utang.</p>}
        </div>
        <p className="muted" style={{ fontSize: 11, margin: "12px 0 0" }}>Financial Health Score adalah indikator edukatif berbasis data yang tersedia, bukan penilaian kredit atau nasihat keuangan. Saldo akun dipakai sebagai proksi dana darurat; pindahkan saldo rekening yang tidak likuid secara manual dalam interpretasi pribadi.</p>
      </section>
)}

      {routeKey === "planning" && (
<section id="planning" className="panel section-card reveal-on-scroll" data-gsap-reveal style={{ padding: 19, marginBottom: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 15 }}>
          <div><h2 style={{ margin: 0, fontSize: 19 }}>Financial Planning & Forecasting</h2><p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>Simulasi berdasarkan rata-rata transaksi tiga bulan kalender sebelumnya.</p></div>
          <select aria-label="Jangka waktu proyeksi" value={forecastMonths} onChange={e => setForecastMonths(Number(e.target.value) as 3 | 6 | 12)} style={field}><option value={3}>3 bulan</option><option value={6}>6 bulan</option><option value={12}>12 bulan</option></select>
        </div>
        {!forecastHasHistory ? <div className="muted" style={{ padding: 16, textAlign: "center", fontSize: 13 }}>Belum cukup riwayat transaksi pada tiga bulan kalender sebelumnya untuk membuat proyeksi. Catat transaksi terlebih dahulu.</div> : <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 10, marginBottom: 16 }}>
            <div style={{ background: "var(--bg)", borderRadius: 10, padding: 13 }}><div className="muted" style={{ fontSize: 12 }}>Rata-rata pemasukan / bulan</div><strong style={{ display: "block", marginTop: 6, color: "var(--green)" }}>{formatIDR(forecastAverageIncome)}</strong></div>
            <div style={{ background: "var(--bg)", borderRadius: 10, padding: 13 }}><div className="muted" style={{ fontSize: 12 }}>Rata-rata pengeluaran / bulan</div><strong style={{ display: "block", marginTop: 6, color: "var(--red)" }}>{formatIDR(forecastAverageExpense)}</strong></div>
            <div style={{ background: "var(--bg)", borderRadius: 10, padding: 13 }}><div className="muted" style={{ fontSize: 12 }}>Estimasi saldo {forecastMonths} bulan</div><strong style={{ display: "block", marginTop: 6, color: forecastBalance >= 0 ? "var(--green)" : "var(--red)" }}>{formatIDR(forecastBalance)}</strong></div>
          </div>
          <div style={{ border: "1px solid var(--line)", borderRadius: 11, padding: 14, marginBottom: 15 }}>
            <h3 style={{ margin: "0 0 10px", fontSize: 14 }}>Simulasi kemampuan menabung</h3>
            <label className="form-label">Target tabungan per bulan (Rp)<input type="number" min="0" step="10000" value={monthlySavingsPlan} onChange={e => setMonthlySavingsPlan(e.target.value)} style={field} placeholder="Contoh: 500000"/></label>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 10, marginTop: 10 }}>
              <div><span className="muted" style={{ fontSize: 12 }}>Estimasi surplus bulanan</span><strong style={{ display: "block", marginTop: 4 }}>{formatIDR(savingCapacity)}</strong></div>
              <div><span className="muted" style={{ fontSize: 12 }}>Akumulasi target {forecastMonths} bulan</span><strong style={{ display: "block", marginTop: 4, color: "var(--green)" }}>{formatIDR(plannedSavingTotal)}</strong></div>
            </div>
            <p className="muted" style={{ fontSize: 12, margin: "10px 0 0" }}>{savingPlanStatus}</p>
          </div>
          <div className="savings-capacity-note" style={{ border: "1px solid var(--line)", borderRadius: 12, padding: 12, marginBottom: 14 }}>
            <strong style={{ fontSize: 13 }}>Kapasitas tabungan berdasarkan riwayat</strong>
            <div style={{ fontSize: 20, fontWeight: 750, marginTop: 5, color: savingCapacity > 0 ? "var(--green)" : "var(--text)" }}>{formatIDR(savingCapacity)} <span className="muted" style={{ fontSize: 11, fontWeight: 400 }}>/ bulan</span></div>
            <p className="muted" style={{ fontSize: 11, lineHeight: 1.5, margin: "5px 0 0" }}>{forecastHasHistory ? "Estimasi surplus rata-rata dari tiga bulan kalender sebelumnya. Gunakan sebagai titik awal dan sisakan ruang untuk kebutuhan tidak rutin." : "Belum cukup riwayat tiga bulan untuk memperkirakan kapasitas tabungan. Catat transaksi terlebih dahulu."}</p>
          </div>
          <div>
            <h3 style={{ margin: "0 0 8px", fontSize: 14 }}>Panduan alokasi pemasukan (50/30/20)</h3>
            <p className="muted" style={{ fontSize: 12, margin: "0 0 10px" }}>Simulasi awal, bukan aturan wajib. Sesuaikan dengan kebutuhan dan kondisi keuangan.</p>
            {allocation.map(item => <div key={item.name} style={{ marginBottom: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 13, marginBottom: 5 }}><span>{item.name} · {item.percent}%</span><strong>{formatIDR(item.amount)}</strong></div>
              <div style={{ height: 8, background: "var(--line)", borderRadius: 20, overflow: "hidden" }}><div style={{ width: item.percent + "%", height: "100%", background: "var(--green)", opacity: item.percent === 20 ? 1 : item.percent === 30 ? .65 : .4 }}/></div>
            </div>)}
          </div>
          <p className="muted" style={{ fontSize: 11, margin: "12px 0 0" }}>Catatan: proyeksi menggunakan saldo saat ini + rata-rata arus kas bersih tiga bulan kalender sebelumnya dikalikan jangka waktu. Hasil bukan jaminan dan tidak memperhitungkan perubahan pendapatan, inflasi, bunga, atau kejadian tak terduga.</p>
        </>}
      </section>
)}

{routeKey === "budgets" && (
<section id="budgets" className="panel section-card reveal-on-scroll compact-finance-panel budget-page" data-gsap-reveal style={{ padding: 19, marginBottom: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 15 }}>
          <div><h2 style={{ margin: 0, fontSize: 19 }}>Budget Management</h2><p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>Atur batas pengeluaran per kategori setiap bulan.</p></div>
          <input className="finance-control" aria-label="Bulan anggaran" type="month" value={budgetMonth} onChange={e => setBudgetMonth(e.target.value || todayLocal().slice(0, 7))} style={{ width: 155, padding: 9, border: "1px solid var(--line)", borderRadius: 9, background: "var(--panel)", color: "var(--text)" }}/>
        </div>
        <div className="budget-summary-grid finance-stat-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 mb-3">
          <FinanceStatCard label="Total anggaran" value={formatIDR(totalBudget)} />
          <FinanceStatCard label="Sudah digunakan" value={formatIDR(totalBudgetSpent)} />
          <FinanceStatCard label="Sisa anggaran" value={formatIDR(totalBudget - totalBudgetSpent)} tone={totalBudget - totalBudgetSpent < 0 ? "default" : "positive"} />
        </div>
        <form className="budget-entry-form" onSubmit={saveBudget} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 8, marginBottom: 16 }}>
          <select className="finance-control" required aria-label="Kategori anggaran" value={budgetCategory} onChange={e => setBudgetCategory(e.target.value)} style={field}><option value="">Pilih kategori pengeluaran</option>{categories.filter(item => item.type === "expense").map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
          <input className="finance-control" required aria-label="Nominal anggaran" type="number" min="1" step="1" placeholder="Anggaran (Rp)" value={budgetAmount} onChange={e => setBudgetAmount(e.target.value)} style={field}/>
          <button disabled={busy} type="submit" style={primary}><Plus size={16}/> Simpan anggaran</button>
        </form>
        {budgetRows.length ? <div className="budget-list" style={{ display: "grid", gap: 12 }}>{budgetRows.map(item => {
          const exceeded = item.percent >= 100; const warning = item.percent >= 80;
          return <MotionCard key={item.id} className="budget-motion-card" style={{ border: "1px solid var(--line)", borderRadius: 11, padding: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", gap: 10 }}><div><strong style={{ fontSize: 14 }}>{item.categoryName}</strong><div className="muted" style={{ fontSize: 12, marginTop: 3 }}>{formatIDR(item.spent)} dari {formatIDR(Number(item.amount))}</div></div><div style={{ display: "flex", alignItems: "center", gap: 8 }}><strong style={{ color: exceeded ? "var(--red)" : warning ? "#d49a24" : "var(--green)", fontSize: 13 }}>{item.percent.toFixed(0)}%</strong><button aria-label={"Hapus anggaran " + item.categoryName} disabled={busy} onClick={() => void deleteBudget(item.id)} style={{ ...button, padding: 6, color: "var(--red)" }}><Trash2 size={14}/></button></div></div>
            <div style={{ height: 9, background: "var(--line)", borderRadius: 20, overflow: "hidden", marginTop: 10 }}><div style={{ height: "100%", width: Math.min(item.percent, 100) + "%", background: exceeded ? "var(--red)" : warning ? "#d49a24" : "var(--green)", borderRadius: 20, transition: "width .2s" }}/></div>
            <div style={{ fontSize: 12, marginTop: 7, color: exceeded ? "var(--red)" : warning ? "#d49a24" : "var(--muted)" }}>{exceeded ? "Anggaran terlampaui. Pertimbangkan untuk menahan pengeluaran." : warning ? "Peringatan: anggaran sudah terpakai minimal 80%." : "Anggaran masih dalam batas aman."}</div>
          </MotionCard>;
        })}</div> : <div className="muted" style={{ textAlign: "center", padding: 24, fontSize: 13 }}>Belum ada anggaran untuk bulan ini. Tambahkan anggaran kategori pertamamu.</div>}
      </section>
)}

      {routeKey === "transactions" && (
<section id="transactions" className="panel section-card reveal-on-scroll compact-finance-panel transactions-page" data-gsap-reveal style={{ padding: 19 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
          <div><h2 style={{ margin: 0, fontSize: 19 }}>Riwayat transaksi</h2><p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>{visibleTransactions.length} transaksi ditampilkan</p></div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button onClick={() => openNew("income")} style={primary}><Plus size={16}/> Pemasukan</button>
            <button onClick={() => openNew("expense")} style={primary}><Plus size={16}/> Pengeluaran</button>
          </div>
        </div>
        <div className="transaction-filter-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 8, marginBottom: 14 }}>
          <div style={{ position: "relative" }}><Search size={16} style={{ position: "absolute", left: 10, top: 12, color: "var(--muted)" }}/><input className="finance-control" aria-label="Cari transaksi" placeholder="Cari transaksi…" value={query} onChange={e => setQuery(e.target.value)} style={{ ...field, paddingLeft: 34 }}/></div>
          <select className="finance-control" aria-label="Filter jenis transaksi" value={filterType} onChange={e => setFilterType(e.target.value as typeof filterType)} style={field}><option value="all">Semua jenis</option><option value="income">Pemasukan</option><option value="expense">Pengeluaran</option></select>
          <input className="finance-control" aria-label="Filter bulan" type="month" value={filterMonth === "all" ? "" : filterMonth} onChange={e => setFilterMonth(e.target.value || "all")} style={field}/>
          {filterMonth !== "all" && <button style={button} onClick={() => setFilterMonth("all")}>Hapus filter bulan <X size={14}/></button>}
        </div>

        {loading ? <p className="muted loading-state" style={{ padding: 22, textAlign: "center" }}>Memuat data…</p> : visibleTransactions.length === 0 ? <div className="empty-state" style={{ textAlign: "center", padding: "36px 12px" }}><Wallet size={30} color="var(--muted)"/><p style={{ fontWeight: 650 }}>{transactions.length ? "Transaksi tidak ditemukan" : "Belum ada transaksi"}</p><p className="muted" style={{ fontSize: 13 }}>Catat transaksi pertamamu menggunakan tombol di atas.</p></div> :
          <div className="transaction-list">{visibleTransactions.map(tx => <motion.div className="transaction-row" key={tx.id} data-motion-card initial={reduceMotion ? false : { opacity: 0, y: 10 }} whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.1 }} whileHover={reduceMotion ? undefined : { x: 3, transition: { duration: 0.16 } }} transition={{ duration: 0.36, ease: "easeOut" }} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "13px 0", borderTop: "1px solid var(--line)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 11, minWidth: 0 }}>
              <div style={{ width: 38, height: 38, borderRadius: 12, display: "grid", placeItems: "center", flexShrink: 0, color: tx.type === "income" ? "var(--green)" : "var(--red)", background: tx.type === "income" ? "color-mix(in srgb,var(--green) 12%,transparent)" : "color-mix(in srgb,var(--red) 12%,transparent)" }}>{tx.type === "income" ? <ArrowDownLeft size={19}/> : <ArrowUpRight size={19}/>}</div>
              <div style={{ minWidth: 0 }}><strong style={{ fontSize: 14, display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{tx.description || (tx.type === "income" ? "Pemasukan" : "Pengeluaran")}</strong><div className="muted" style={{ fontSize: 12, marginTop: 3 }}>{tx.transaction_date} · {categoryMap.get(tx.category_id ?? "") ?? "Tanpa kategori"}</div></div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
              <strong style={{ color: tx.type === "income" ? "var(--green)" : "var(--red)", fontSize: 14, whiteSpace: "nowrap" }}>{tx.type === "income" ? "+ " : "− "}{formatIDR(Number(tx.amount))}</strong>
              <button aria-label="Edit transaksi" onClick={() => openEdit(tx)} style={{ ...button, padding: 7 }}><Pencil size={15}/></button>
              <button aria-label="Hapus transaksi" disabled={busy} onClick={() => void deleteTransaction(tx)} style={{ ...button, padding: 7, color: "var(--red)" }}><Trash2 size={15}/></button>
            </div>
          </motion.div>)}</div>}
        <p className="muted" role="status" style={{ fontSize: 12, margin: "14px 0 0" }}>{message}</p>
      </section>
)}
      <footer className="muted" style={{ fontSize: 12, textAlign: "center", padding: 22 }}>FinTrack · Catat dengan sadar, kelola dengan bijak.</footer>
    </div>

    {showForm && <Modal title={editingId ? "Edit transaksi" : draft.type === "income" ? "Tambah pemasukan" : "Tambah pengeluaran"} onClose={() => { setShowForm(false); setEditingId(null); setError(""); }}>
      <form onSubmit={saveTransaction} style={{ display: "grid", gap: 12 }}>
        <label className="form-label">Jenis transaksi<select value={draft.type} onChange={e => { const type = e.target.value as TransactionType; setDraft(d => ({ ...d, type, category_id: categories.find(c => c.type === type)?.id ?? "" })); }} style={field}><option value="income">Pemasukan</option><option value="expense">Pengeluaran</option></select></label>
        <label className="form-label">Nominal (Rp)<input type="number" min="1" step="1" inputMode="numeric" required value={draft.amount} onChange={e => setDraft(d => ({ ...d, amount: e.target.value }))} placeholder="Contoh: 150000" style={field}/></label>
        <label className="form-label">Kategori<select value={draft.category_id} onChange={e => setDraft(d => ({ ...d, category_id: e.target.value }))} style={field}><option value="">Tanpa kategori</option>{categories.filter(c => c.type === draft.type).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="form-label">Deskripsi<input maxLength={240} value={draft.description} onChange={e => setDraft(d => ({ ...d, description: e.target.value }))} placeholder="Contoh: Gaji bulan Desember" style={field}/></label>
        <label className="form-label">Tanggal<input type="date" required value={draft.transaction_date} onChange={e => setDraft(d => ({ ...d, transaction_date: e.target.value }))} style={field}/></label>
        <button disabled={busy} type="submit" style={{ ...primary, padding: 12, opacity: busy ? .65 : 1 }}>{busy ? "Menyimpan…" : editingId ? "Simpan perubahan" : "Simpan transaksi"}</button>
      </form>
    </Modal>}

    {showCategories && <Modal title="Kelola kategori" onClose={() => setShowCategories(false)}>
      <form onSubmit={addCategory} style={{ display: "grid", gap: 10, marginBottom: 18 }}>
        <label className="form-label">Nama kategori<input maxLength={60} required value={newCategory} onChange={e => setNewCategory(e.target.value)} placeholder="Contoh: Investasi" style={field}/></label>
        <label className="form-label">Jenis<select value={newCategoryType} onChange={e => setNewCategoryType(e.target.value as TransactionType)} style={field}><option value="expense">Pengeluaran</option><option value="income">Pemasukan</option></select></label>
        <button disabled={busy} type="submit" style={primary}><Plus size={16}/> Tambah kategori</button>
      </form>
      <div style={{ display: "grid", gap: 7, maxHeight: 330, overflow: "auto" }}>
        {categories.map(c => <div key={c.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "9px 10px", border: "1px solid var(--line)", borderRadius: 9, gap: 8 }}>
          <div><strong style={{ fontSize: 13 }}>{c.name}</strong><div className="muted" style={{ fontSize: 11 }}>{c.type === "income" ? "Pemasukan" : "Pengeluaran"}{c.user_id ? " · Kategori saya" : " · Bawaan"}</div></div>
          {c.user_id && <button disabled={busy} onClick={() => void deleteCategory(c)} aria-label={"Hapus kategori " + c.name} style={{ ...button, color: "var(--red)", padding: 7 }}><Trash2 size={14}/></button>}
        </div>)}
      </div>
    </Modal>}

    {showBalance && <Modal title="Atur saldo awal" onClose={() => setShowBalance(false)}>
      <p className="muted" style={{ fontSize: 13, marginTop: 0 }}>Masukkan saldo yang sudah kamu miliki sebelum mulai mencatat transaksi di FinTrack.</p>
      <form onSubmit={saveOpeningBalance} style={{ display: "grid", gap: 12 }}>
        <label className="form-label">Saldo awal (Rp)<input type="number" min="0" step="1" required value={openingInput} onChange={e => setOpeningInput(e.target.value)} style={field}/></label>
        <button disabled={busy} type="submit" style={primary}>{busy ? "Menyimpan…" : "Simpan saldo awal"}</button>
      </form>
    </Modal>}
  </main>;
}

function Summary({ title, value, color, icon }: { title: string; value: number; color: string; icon: React.ReactNode }) {
  return <MotionCard className="panel" style={{ padding: 16 }}><div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><span className="muted" style={{ fontSize: 12 }}>{title}</span><span style={{ color }}>{icon}</span></div><div className="money-value" style={{ fontSize: 21, fontWeight: 750, marginTop: 10 }}>{formatIDR(value)}</div></MotionCard>;
}
function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return <div role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }} style={{ position: "fixed", inset: 0, zIndex: 50, background: "rgba(0,0,0,.55)", display: "grid", placeItems: "center", padding: 16 }}>
    <section role="dialog" aria-modal="true" aria-label={title} data-lenis-prevent className="panel" style={{ width: "100%", maxWidth: 480, maxHeight: "90vh", overflow: "auto", padding: 20, boxShadow: "0 20px 70px rgba(0,0,0,.25)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}><h2 style={{ margin: 0, fontSize: 18 }}>{title}</h2><button onClick={onClose} aria-label="Tutup" style={{ border: 0, background: "transparent", color: "var(--text)", cursor: "pointer" }}><X size={19}/></button></div>
      {children}
    </section>
  </div>;
}
