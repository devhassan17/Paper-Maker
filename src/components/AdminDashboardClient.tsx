"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  Ban,
  Check,
  CheckCircle2,
  CreditCard,
  Database,
  Edit3,
  Eye,
  Gift,
  LayoutDashboard,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { GEMINI_MODELS } from "@/data/curriculum";
import { getPaidPlans, getPlanByTier } from "@/lib/plans";
import {
  ActivityLog,
  AdminStats,
  AppSettings,
  PaymentMethod,
  PaymentRecord,
  PayoutRecord,
  PlanTier,
  PublicUser,
  SubscriptionStatus,
  UserRole,
} from "@/types/saas";

type AdminTab =
  | "overview"
  | "users"
  | "payments"
  | "referrals"
  | "settings"
  | "logs";

interface AdminOverviewResponse {
  admin: PublicUser;
  stats: AdminStats;
  users: PublicUser[];
  payments: PaymentRecord[];
  payouts: PayoutRecord[];
  settings: AppSettings;
  logs: ActivityLog[];
}

export function AdminDashboardClient() {
  const router = useRouter();
  const [tab, setTab] = useState<AdminTab>("overview");
  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Filters
  const [userSearch, setUserSearch] = useState("");
  const [userFilter, setUserFilter] = useState<string>("all");
  const [paymentFilter, setPaymentFilter] = useState<string>("all");
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);

  // Create User Modal
  const [showCreateUser, setShowCreateUser] = useState(false);
  const [newUFullName, setNewUFullName] = useState("");
  const [newUUsername, setNewUUsername] = useState("");
  const [newUPhone, setNewUPhone] = useState("");
  const [newUSchool, setNewUSchool] = useState("");
  const [newUEmail, setNewUEmail] = useState("");
  const [newUPassword, setNewUPassword] = useState("");
  const [newURefCode, setNewURefCode] = useState("");
  const [newURole, setNewURole] = useState<UserRole>("teacher");
  const [newUStatus, setNewUStatus] = useState<SubscriptionStatus>("trial");
  const [newUPlanTier, setNewUPlanTier] = useState<PlanTier>("free");

  // Edit User Modal
  const [editingUser, setEditingUser] = useState<PublicUser | null>(null);
  const [editForm, setEditForm] = useState({
    fullName: "",
    username: "",
    email: "",
    phone: "",
    schoolName: "",
    role: "teacher" as UserRole,
    referralCode: "",
    subscriptionStatus: "trial" as SubscriptionStatus,
    planTier: "free" as PlanTier,
    subscriptionEndsAt: "",
    trialLimitOverride: "",
    dailyLimitOverride: "",
    referralBalance: "0",
    totalReferralEarned: "0",
    notes: "",
    password: "",
  });

  // Manual Payment Modal
  const [showManualPay, setShowManualPay] = useState(false);
  const [manualUserId, setManualUserId] = useState("");
  const [manualPlanTier, setManualPlanTier] =
    useState<PlanTier>("teacher_basic");
  const [manualAmount, setManualAmount] = useState("1500");
  const [manualDays, setManualDays] = useState("30");
  const [manualMethod, setManualMethod] =
    useState<PaymentMethod>("Cash / Manual");
  const [manualTrx, setManualTrx] = useState("");
  const [manualCreditRef, setManualCreditRef] = useState(true);
  const [manualNote, setManualNote] = useState("");

  // Settings form
  const [settingsForm, setSettingsForm] = useState<AppSettings | null>(null);
  const [adminUsernameUpdate, setAdminUsernameUpdate] = useState("");
  const [adminPasswordUpdate, setAdminPasswordUpdate] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((c) => (c === msg ? null : c)), 3500);
  };

  const applyOverviewData = useCallback((json: AdminOverviewResponse) => {
    setData(json);
    setSettingsForm(json.settings);
    setManualAmount(String(json.settings.accountPricePkr));
    setManualDays(String(json.settings.subscriptionDays));
    setAdminUsernameUpdate(json.admin.username);
  }, []);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/overview");
      if (res.status === 401 || res.status === 403) {
        router.replace("/login");
        return;
      }
      const json = (await res.json()) as AdminOverviewResponse & {
        error?: string;
      };
      if (!res.ok) {
        setError(json.error || "Failed to load admin panel.");
        return;
      }
      applyOverviewData(json);
    } catch {
      setError("Network error while loading Main Admin Panel.");
    } finally {
      setLoading(false);
    }
  }, [router, applyOverviewData]);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/overview")
      .then(async (res) => {
        if (!active) return;
        if (res.status === 401 || res.status === 403) {
          router.replace("/login");
          return;
        }
        const json = (await res.json()) as AdminOverviewResponse & {
          error?: string;
        };
        if (!active) return;
        if (!res.ok) {
          setError(json.error || "Failed to load admin panel.");
        } else {
          applyOverviewData(json);
        }
      })
      .catch(() => {
        if (active) setError("Network error while loading Main Admin Panel.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [router, applyOverviewData]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const openEditModal = (u: PublicUser) => {
    setEditingUser(u);
    setEditForm({
      fullName: u.fullName,
      username: u.username,
      email: u.email,
      phone: u.phone,
      schoolName: u.schoolName,
      role: u.role,
      referralCode: u.referralCode,
      subscriptionStatus: u.subscriptionStatus,
      planTier: u.planTier || "free",
      subscriptionEndsAt: u.subscriptionEndsAt
        ? u.subscriptionEndsAt.slice(0, 10)
        : "",
      trialLimitOverride:
        u.trialLimitOverride !== null ? String(u.trialLimitOverride) : "",
      dailyLimitOverride:
        u.dailyLimitOverride !== null ? String(u.dailyLimitOverride) : "",
      referralBalance: String(u.referralBalance),
      totalReferralEarned: String(u.totalReferralEarned),
      notes: u.notes,
      password: "",
    });
  };

  const handleSaveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setBusyId(editingUser.id);
    setError(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: editingUser.id,
          fullName: editForm.fullName,
          username: editForm.username,
          email: editForm.email,
          phone: editForm.phone,
          schoolName: editForm.schoolName,
          role: editForm.role,
          referralCode: editForm.referralCode,
          subscriptionStatus: editForm.subscriptionStatus,
          planTier: editForm.planTier,
          subscriptionEndsAt: editForm.subscriptionEndsAt
            ? new Date(`${editForm.subscriptionEndsAt}T23:59:59.000Z`).toISOString()
            : null,
          trialLimitOverride:
            editForm.trialLimitOverride.trim() === ""
              ? null
              : Number(editForm.trialLimitOverride),
          dailyLimitOverride:
            editForm.dailyLimitOverride.trim() === ""
              ? null
              : Number(editForm.dailyLimitOverride),
          referralBalance: Number(editForm.referralBalance),
          totalReferralEarned: Number(editForm.totalReferralEarned),
          notes: editForm.notes,
          password: editForm.password.trim() || undefined,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || "Failed to update user.");
        return;
      }
      setEditingUser(null);
      showToast("User updated successfully!");
      await loadOverview();
    } finally {
      setBusyId(null);
    }
  };

  const handleQuickUserAction = async (
    userId: string,
    quickAction:
      | "activate_30d"
      | "suspend"
      | "unsuspend"
      | "make_partner"
      | "remove_partner"
  ) => {
    setBusyId(userId);
    setError(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, quickAction }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || "Action failed.");
        return;
      }
      showToast(
        quickAction === "activate_30d"
          ? "Account activated / extended!"
          : quickAction === "suspend"
            ? "Account suspended."
            : quickAction === "make_partner"
              ? "Promoted to Partner (50% Direct + 10% Nested)!"
              : quickAction === "remove_partner"
                ? "Changed back to standard Teacher."
                : "Account unsuspended."
      );
      await loadOverview();
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteUser = async (u: PublicUser) => {
    if (!window.confirm(`Permanently delete @${u.username} (${u.fullName})?`)) {
      return;
    }
    setBusyId(u.id);
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/users?userId=${encodeURIComponent(u.id)}`,
        { method: "DELETE" }
      );
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || "Failed to delete user.");
        return;
      }
      showToast(`Deleted @${u.username}`);
      await loadOverview();
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyId("create-user");
    setError(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: newUFullName,
          username: newUUsername,
          email: newUEmail,
          phone: newUPhone,
          schoolName: newUSchool,
          password: newUPassword,
          referralCodeUsed: newURefCode,
          role: newURole,
          subscriptionStatus: newUStatus,
          planTier: newUPlanTier,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || "Failed to create user.");
        return;
      }
      setShowCreateUser(false);
      setNewUFullName("");
      setNewUUsername("");
      setNewUPhone("");
      setNewUSchool("");
      setNewUEmail("");
      setNewUPassword("");
      setNewURefCode("");
      showToast("New account created!");
      await loadOverview();
    } finally {
      setBusyId(null);
    }
  };

  const handleReviewPayment = async (
    payment: PaymentRecord,
    action: "approve" | "reject"
  ) => {
    const adminNote =
      action === "reject"
        ? window.prompt("Optional rejection reason for teacher:") || ""
        : "";
    setBusyId(payment.id);
    setError(null);
    try {
      const res = await fetch("/api/admin/payments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentId: payment.id, action, adminNote }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || "Failed to update payment.");
        return;
      }
      showToast(
        action === "approve"
          ? `Approved Rs. ${payment.amountPkr} & activated @${payment.userUsername}!`
          : `Rejected payment from @${payment.userUsername}.`
      );
      await loadOverview();
    } finally {
      setBusyId(null);
    }
  };

  const handleRecordManualPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyId("manual-pay");
    setError(null);
    try {
      const res = await fetch("/api/admin/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUserId: manualUserId,
          planTier: manualPlanTier,
          amountPkr: Number(manualAmount),
          days: Number(manualDays),
          method: manualMethod,
          transactionId: manualTrx,
          creditReferrer: manualCreditRef,
          adminNote: manualNote,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || "Failed to record payment.");
        return;
      }
      setShowManualPay(false);
      setManualTrx("");
      setManualNote("");
      showToast("Payment recorded, account activated & referral credited!");
      await loadOverview();
    } finally {
      setBusyId(null);
    }
  };

  const handleProcessPayout = async (
    payout: PayoutRecord,
    action: "paid" | "reject"
  ) => {
    const refOrNote =
      action === "paid"
        ? window.prompt("Enter JazzCash / EasyPaisa / Bank Transaction Ref:") || ""
        : window.prompt("Reason for rejecting (balance will be refunded):") || "";

    setBusyId(payout.id);
    setError(null);
    try {
      const res = await fetch("/api/admin/payouts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payoutId: payout.id,
          action,
          transactionRef: action === "paid" ? refOrNote : "",
          adminNote: action === "reject" ? refOrNote : "",
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || "Failed to process payout.");
        return;
      }
      showToast(
        action === "paid"
          ? `Marked Rs. ${payout.amountPkr} payout as Paid!`
          : `Rejected & refunded Rs. ${payout.amountPkr} to @${payout.userUsername}.`
      );
      await loadOverview();
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settingsForm) return;
    setSavingSettings(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...settingsForm,
          adminUsername:
            adminUsernameUpdate.trim() &&
            adminUsernameUpdate.trim() !== data?.admin.username
              ? adminUsernameUpdate.trim()
              : undefined,
          adminNewPassword: adminPasswordUpdate.trim() || undefined,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || "Failed to save settings.");
        return;
      }
      setAdminPasswordUpdate("");
      showToast("All SaaS settings saved!");
      await loadOverview();
    } finally {
      setSavingSettings(false);
    }
  };

  const handleUpdateEnabledServices = async (
    nextServices: NonNullable<AppSettings["enabledServices"]>
  ) => {
    if (!settingsForm) return;
    setSettingsForm({ ...settingsForm, enabledServices: nextServices });
    setSavingSettings(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabledServices: nextServices }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || "Failed to update service visibility.");
        return;
      }
      showToast("Portal service visibility updated!");
      await loadOverview();
    } finally {
      setSavingSettings(false);
    }
  };

  const filteredUsers = useMemo(() => {
    if (!data) return [];
    const q = userSearch.trim().toLowerCase();
    return data.users.filter((u) => {
      if (userFilter !== "all") {
        if (userFilter === "admin" && u.role !== "admin") return false;
        if (userFilter === "partner" && u.role !== "partner") return false;
        if (
          userFilter !== "admin" &&
          userFilter !== "partner" &&
          u.effectiveStatus !== userFilter
        )
          return false;
      }
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q) ||
        u.schoolName.toLowerCase().includes(q) ||
        u.referralCode.toLowerCase().includes(q)
      );
    });
  }, [data, userSearch, userFilter]);

  const filteredPayments = useMemo(() => {
    if (!data) return [];
    if (paymentFilter === "all") return data.payments;
    return data.payments.filter((p) => p.status === paymentFilter);
  }, [data, paymentFilter]);

  const referralLeaders = useMemo(() => {
    if (!data) return [];
    return data.users
      .map((u) => {
        const directRefs = data.users.filter((x) => x.referredByUserId === u.id);
        const directIds = new Set(directRefs.map((x) => x.id));
        const nestedRefs = data.users.filter(
          (x) =>
            x.referredByUserId &&
            directIds.has(x.referredByUserId) &&
            x.id !== u.id
        );
        const activeRefs = directRefs.filter(
          (x) => x.effectiveStatus === "active"
        ).length;
        return {
          user: u,
          totalRefs: directRefs.length,
          nestedRefsCount: nestedRefs.length,
          activeRefs,
        };
      })
      .filter(
        (item) =>
          item.totalRefs > 0 ||
          item.nestedRefsCount > 0 ||
          item.user.totalReferralEarned > 0
      )
      .sort((a, b) => b.user.totalReferralEarned - a.user.totalReferralEarned);
  }, [data]);

  if (loading || !data || !settingsForm) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-white">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-400" />
          Loading Main Admin Control Center...
        </div>
      </div>
    );
  }

  const { stats, users, payments, payouts, logs, admin } = data;
  const previewCommission = Math.round(
    (settingsForm.accountPricePkr * settingsForm.referralCommissionPercent) / 100
  );
  const previewNestedCommission = Math.round(
    (settingsForm.accountPricePkr *
      (settingsForm.nestedReferralCommissionPercent ?? 5)) /
      100
  );
  const partnerDirectPct = settingsForm.partnerReferralCommissionPercent ?? 50;
  const partnerNestedPct =
    settingsForm.partnerNestedReferralCommissionPercent ?? 10;
  const previewPartnerDirect = Math.round(
    (settingsForm.accountPricePkr * partnerDirectPct) / 100
  );
  const previewPartnerNested = Math.round(
    (settingsForm.accountPricePkr * partnerNestedPct) / 100
  );

  return (
    <div className="min-h-screen bg-slate-100">
      {/* TOP BAR */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950 text-white">
        <div className="mx-auto max-w-7xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-emerald-500 text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-extrabold tracking-tight">
                  Main Admin Control Center
                </h1>
                <span
                  className={
                    stats.storageMode === "postgres"
                      ? "hidden sm:inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 px-2 py-0.5 text-[10px] font-bold text-emerald-300"
                      : "hidden sm:inline-flex items-center gap-1 rounded-full bg-amber-500/20 border border-amber-400/30 px-2 py-0.5 text-[10px] font-bold text-amber-300"
                  }
                >
                  <Database className="h-3 w-3" />
                  {stats.storageMode === "postgres"
                    ? "PostgreSQL Connected"
                    : "Local Dev DB"}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Signed in as @{admin.username} • Full SaaS Management
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadOverview}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition"
              title="Refresh data"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
            <Link
              href="/services"
              className="inline-flex items-center gap-1.5 rounded-xl border border-purple-500/40 bg-purple-950/60 px-3 py-1.5 text-xs font-bold text-purple-200 hover:bg-purple-900/70 transition"
              title="Open AI Services Hub (Chat, Voice Call, Images, Voice Notes, Stickers & GIFs)"
            >
              <span className="hidden sm:inline">AI Services</span>
            </Link>
            <Link
              href="/papers"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-emerald-300 hover:bg-slate-800 transition"
              title="All Generated Papers & Answer Sheets Archive"
            >
              <span className="hidden sm:inline">All Papers</span>
            </Link>
            <Link
              href="/admin/logs"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-500 transition"
              title="Open Complete Logs: Who Logged In & Every Generated Paper"
            >
              <Activity className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Complete Logs</span>
            </Link>
            <Link
              href="/studio"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Paper Studio</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:text-rose-300 hover:border-rose-500/40 transition"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 space-y-6">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
            <button type="button" onClick={() => setError(null)}>
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {toast && (
          <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xl">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            {toast}
          </div>
        )}

        {/* NAVIGATION TABS */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "overview", label: "Overview", icon: LayoutDashboard },
              {
                id: "users",
                label: `Teachers & Users (${users.length})`,
                icon: Users,
              },
              {
                id: "payments",
                label: `Payments (${payments.length})`,
                badge: stats.pendingPayments,
                icon: CreditCard,
              },
              {
                id: "referrals",
                label: "Referrals & Payouts",
                badge: stats.pendingPayouts,
                icon: Gift,
              },
              { id: "settings", label: "SaaS Settings", icon: Settings },
              { id: "logs", label: "Audit Logs", icon: Activity },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            const badge = "badge" in item ? item.badge : 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={
                  active
                    ? "inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition"
                    : "inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                }
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
                {badge > 0 && (
                  <span className="rounded-full bg-rose-500 px-1.5 py-0.2 text-[10px] font-bold text-white">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* ==================== TAB 1: OVERVIEW ==================== */}
        {tab === "overview" && (
          <div className="space-y-6">
            {(stats.pendingPayments > 0 || stats.pendingPayouts > 0) && (
              <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs font-semibold text-amber-950">
                  <strong>Action Needed:</strong>{" "}
                  {stats.pendingPayments > 0 &&
                    `${stats.pendingPayments} pending Rs. ${settingsForm.accountPricePkr} payment(s) awaiting approval. `}
                  {stats.pendingPayouts > 0 &&
                    `${stats.pendingPayouts} teacher referral payout request(s) pending.`}
                </div>
                <div className="flex items-center gap-2">
                  {stats.pendingPayments > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentFilter("pending");
                        setTab("payments");
                      }}
                      className="rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
                    >
                      Review Payments
                    </button>
                  )}
                  {stats.pendingPayouts > 0 && (
                    <button
                      type="button"
                      onClick={() => setTab("referrals")}
                      className="rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
                    >
                      Review Payouts
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                <div className="text-[11px] font-bold uppercase text-slate-400">
                  Teachers &amp; Partners
                </div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-3xl font-black text-slate-900">
                    {stats.totalTeachers}
                  </span>
                  <span className="rounded-full bg-purple-100 px-2 py-0.5 text-[11px] font-extrabold text-purple-800">
                    {stats.totalPartners ?? 0} Partners
                  </span>
                </div>
                <div className="mt-2 text-xs text-slate-600">
                  <span className="font-bold text-emerald-700">
                    {stats.activeSubscriptions} Active
                  </span>{" "}
                  • {stats.trialUsers} Trial • {stats.expiredOrSuspended}{" "}
                  Exp/Susp
                </div>
              </div>

              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 shadow-2xs">
                <div className="text-[11px] font-bold uppercase text-emerald-700">
                  Gross Revenue (PKR)
                </div>
                <div className="mt-1 text-3xl font-black text-emerald-950">
                  Rs. {stats.grossRevenuePkr.toLocaleString()}
                </div>
                <div className="mt-2 text-xs font-semibold text-emerald-800">
                  Net after referrals: Rs. {stats.netRevenuePkr.toLocaleString()}
                </div>
              </div>

              <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-5 shadow-2xs">
                <div className="text-[11px] font-bold uppercase text-indigo-700">
                  Referral Commissions ({settingsForm.referralCommissionPercent}% /{" "}
                  {partnerDirectPct}% Partner)
                </div>
                <div className="mt-1 text-3xl font-black text-indigo-950">
                  Rs. {stats.totalCommissionsPkr.toLocaleString()}
                </div>
                <div className="mt-2 text-xs text-indigo-800">
                  Paid: Rs. {stats.totalPayoutsPaidPkr.toLocaleString()} •
                  Pending: Rs. {stats.pendingPayoutsPkr.toLocaleString()}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                <div className="text-[11px] font-bold uppercase text-slate-400">
                  AI Papers Generated
                </div>
                <div className="mt-1 text-3xl font-black text-slate-900">
                  {stats.totalPapersGenerated}
                </div>
                <div className="mt-2 text-xs text-slate-500">
                  Price: Rs. {settingsForm.accountPricePkr} /{" "}
                  {settingsForm.subscriptionDays}d
                </div>
              </div>
            </div>

            {stats.storageMode === "local-file" && (
              <div className="rounded-2xl border border-slate-300 bg-white p-4 text-xs text-slate-700">
                <strong className="text-slate-900">
                  Vercel Production Tip:
                </strong>{" "}
                Currently running on Local Dev file storage (
                <code>.data/saas-db.json</code>). Before launching on Vercel,
                add a free Neon or Supabase <code>DATABASE_URL</code> in Vercel
                Environment Variables — tables and your predefined Admin account
                auto-initialize automatically!
              </div>
            )}

            {/* Recent Activity */}
            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  Recent Platform Activity
                </h2>
                <button
                  type="button"
                  onClick={() => setTab("logs")}
                  className="text-xs font-bold text-emerald-700 hover:underline"
                >
                  View all logs
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {logs.slice(0, 8).map((l) => (
                  <div
                    key={l.id}
                    className="px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="inline-flex rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700 mr-2">
                        {l.action}
                      </span>
                      <span className="font-semibold text-slate-900">
                        @{l.actorUsername}
                      </span>{" "}
                      <span className="text-slate-600">— {l.details}</span>
                    </div>
                    <span className="text-[11px] text-slate-400">
                      {new Date(l.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 2: TEACHERS & USERS ==================== */}
        {tab === "users" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search teacher, username, phone, ref code..."
                    className="w-64 sm:w-80 rounded-xl border border-slate-300 bg-white pl-8 pr-3 py-2 text-xs text-slate-900"
                  />
                </div>
                {[
                  "all",
                  "partner",
                  "active",
                  "trial",
                  "expired",
                  "suspended",
                  "admin",
                ].map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setUserFilter(f)}
                    className={
                      userFilter === f
                        ? f === "partner"
                          ? "rounded-lg bg-purple-700 px-2.5 py-1.5 text-[11px] font-bold text-white"
                          : "rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-white capitalize"
                        : f === "partner"
                          ? "rounded-lg border border-purple-200 bg-purple-50 px-2.5 py-1.5 text-[11px] font-bold text-purple-800 hover:bg-purple-100"
                          : "rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 capitalize"
                    }
                  >
                    {f === "partner"
                      ? `Partners (${partnerDirectPct}%+${partnerNestedPct}%)`
                      : f}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setNewURole("partner");
                    setShowCreateUser(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-purple-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-purple-800 transition"
                >
                  <Plus className="h-3.5 w-3.5" /> Create Partner ({partnerDirectPct}%)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNewURole("teacher");
                    setShowCreateUser(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800 transition"
                >
                  <Plus className="h-3.5 w-3.5" /> Create Account
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                  <tr>
                    <th className="px-4 py-3">User / School</th>
                    <th className="px-4 py-3">Plan &amp; Expiry</th>
                    <th className="px-4 py-3">Ref Code / Referred By</th>
                    <th className="px-4 py-3">Papers</th>
                    <th className="px-4 py-3">Ref Wallet</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-slate-900">
                            {u.fullName}
                          </span>
                          {u.role === "admin" && (
                            <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-extrabold text-indigo-800">
                              ADMIN
                            </span>
                          )}
                          {u.role === "partner" && (
                            <span className="rounded bg-purple-100 px-1.5 py-0.5 text-[10px] font-extrabold text-purple-800">
                              PARTNER {u.directCommissionPercent}%+{u.nestedCommissionPercent}%
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          @{u.username}
                          {u.phone ? ` • ${u.phone}` : ""}
                        </div>
                        {u.schoolName && (
                          <div className="text-[11px] text-slate-400">
                            {u.schoolName}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={
                            u.effectiveStatus === "active"
                              ? "inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800"
                              : u.effectiveStatus === "trial"
                                ? "inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800"
                                : "inline-flex rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-800"
                          }
                        >
                          {u.role === "admin"
                            ? "Main Admin"
                            : u.effectiveStatus === "active"
                              ? `${u.planLabel} (${u.daysLeft}d)`
                              : u.effectiveStatus === "trial"
                                ? `Trial (${u.trialRemaining}/${u.trialLimit})`
                                : u.effectiveStatus}
                        </span>
                        {u.subscriptionEndsAt && u.role !== "admin" && (
                          <div className="text-[10px] text-slate-400 mt-0.5">
                            Ends{" "}
                            {new Date(u.subscriptionEndsAt).toLocaleDateString()}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-mono font-bold text-emerald-700">
                          {u.referralCode}
                        </div>
                        {u.referredByCode && (
                          <div className="text-[10px] text-slate-500">
                            By: <span className="font-mono">{u.referredByCode}</span>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-800">
                          {u.papersGenerated} total
                        </div>
                        {u.role !== "admin" && u.effectiveStatus === "active" && (
                          <div className="text-[10px] text-emerald-700 font-semibold">
                            Today: {u.papersToday}/{u.dailyLimit}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">
                          Rs. {u.referralBalance.toLocaleString()}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Total: Rs. {u.totalReferralEarned.toLocaleString()}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {u.role !== "admin" && (
                            <>
                              <button
                                type="button"
                                disabled={busyId === u.id}
                                onClick={() =>
                                  handleQuickUserAction(
                                    u.id,
                                    u.role === "partner"
                                      ? "remove_partner"
                                      : "make_partner"
                                  )
                                }
                                title={
                                  u.role === "partner"
                                    ? "Remove Partner status (revert to Teacher 30%/5%)"
                                    : `Promote to Partner (${partnerDirectPct}% Direct + ${partnerNestedPct}% Nested)`
                                }
                                className={
                                  u.role === "partner"
                                    ? "rounded-lg bg-purple-700 px-2 py-1 text-[11px] font-bold text-white hover:bg-purple-800"
                                    : "rounded-lg bg-purple-50 border border-purple-200 px-2 py-1 text-[11px] font-bold text-purple-800 hover:bg-purple-100"
                                }
                              >
                                {u.role === "partner" ? "Partner ✓" : "Partner"}
                              </button>
                              <button
                                type="button"
                                disabled={busyId === u.id}
                                onClick={() =>
                                  handleQuickUserAction(u.id, "activate_30d")
                                }
                                title={`Activate / Extend +${settingsForm.subscriptionDays} days`}
                                className="rounded-lg bg-emerald-50 border border-emerald-200 px-2 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100"
                              >
                                +{settingsForm.subscriptionDays}d
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditModal(u)}
                            title="Edit all details & reset password"
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:text-indigo-700 hover:border-indigo-200"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          {u.id !== admin.id && (
                            <>
                              <button
                                type="button"
                                disabled={busyId === u.id}
                                onClick={() =>
                                  handleQuickUserAction(
                                    u.id,
                                    u.effectiveStatus === "suspended"
                                      ? "unsuspend"
                                      : "suspend"
                                  )
                                }
                                title={
                                  u.effectiveStatus === "suspended"
                                    ? "Unsuspend user"
                                    : "Suspend user"
                                }
                                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:text-amber-700 hover:border-amber-200"
                              >
                                {u.effectiveStatus === "suspended" ? (
                                  <UserCheck className="h-3.5 w-3.5" />
                                ) : (
                                  <Ban className="h-3.5 w-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                disabled={busyId === u.id}
                                onClick={() => handleDeleteUser(u)}
                                title="Delete user"
                                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:text-rose-700 hover:border-rose-200"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ==================== TAB 3: PAYMENTS & APPROVALS ==================== */}
        {tab === "payments" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {["all", "pending", "approved", "rejected"].map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setPaymentFilter(f)}
                    className={
                      paymentFilter === f
                        ? "rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white capitalize"
                        : "rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 capitalize"
                    }
                  >
                    {f}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowManualPay(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800 transition"
              >
                <Plus className="h-3.5 w-3.5" /> Record Manual Payment
              </button>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-x-auto">
              {filteredPayments.length === 0 ? (
                <p className="p-10 text-center text-xs text-slate-500">
                  No payments in this filter.
                </p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                    <tr>
                      <th className="px-4 py-3">Teacher</th>
                      <th className="px-4 py-3">Amount &amp; Method</th>
                      <th className="px-4 py-3">Trx ID / Sender</th>
                      <th className="px-4 py-3">
                        Referrals ({settingsForm.referralCommissionPercent}%/
                        {settingsForm.nestedReferralCommissionPercent ?? 5}% •
                        Partner {partnerDirectPct}%/{partnerNestedPct}%)
                      </th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredPayments.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">
                            {p.userName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            @{p.userUsername} •{" "}
                            {new Date(p.createdAt).toLocaleDateString()}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-extrabold text-slate-900">
                            Rs. {p.amountPkr.toLocaleString()}
                          </div>
                          <div className="text-[11px] font-semibold text-indigo-700">
                            {getPlanByTier(p.planTier, settingsForm).name}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {p.method}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-mono font-bold text-slate-800">
                            {p.transactionId}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            From: {p.senderAccount || "—"}
                          </div>
                          {p.receiptImage && (
                            <button
                              type="button"
                              onClick={() => setReceiptPreview(p.receiptImage)}
                              className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 hover:underline"
                            >
                              <Eye className="h-3 w-3" /> View Receipt
                            </button>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {p.referrerUserId ? (
                            <div className="space-y-0.5">
                              <div>
                                <span className="font-bold text-emerald-700">
                                  L1: Rs.{" "}
                                  {p.referralCommissionPkr.toLocaleString()}
                                </span>
                                <span className="block text-[10px] text-slate-500">
                                  To: {p.referrerName}
                                </span>
                              </div>
                              {p.nestedReferrerUserId && (
                                <div className="pt-0.5 border-t border-slate-100">
                                  <span className="font-bold text-indigo-700">
                                    L2: Rs.{" "}
                                    {(
                                      p.nestedReferralCommissionPkr || 0
                                    ).toLocaleString()}
                                  </span>
                                  <span className="block text-[10px] text-slate-500">
                                    Nested: {p.nestedReferrerName}
                                  </span>
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400">Direct signup</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={
                              p.status === "approved"
                                ? "rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800"
                                : p.status === "rejected"
                                  ? "rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-800"
                                  : "rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800"
                            }
                          >
                            {p.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {p.status === "pending" ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busyId === p.id}
                                onClick={() => handleReviewPayment(p, "approve")}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                              >
                                <Check className="h-3.5 w-3.5" /> Approve
                              </button>
                              <button
                                type="button"
                                disabled={busyId === p.id}
                                onClick={() => handleReviewPayment(p, "reject")}
                                className="inline-flex items-center gap-1 rounded-lg bg-rose-50 border border-rose-200 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                              >
                                <X className="h-3.5 w-3.5" /> Reject
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400">
                              By @{p.reviewedBy || "admin"}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* ==================== TAB 4: REFERRALS & PAYOUTS ==================== */}
        {tab === "referrals" && (
          <div className="space-y-6">
            {/* Payout Requests Queue */}
            <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2">
                <Wallet className="h-4 w-4 text-emerald-700" />
                <h2 className="text-sm font-bold text-slate-900">
                  Teacher Commission Withdrawal Requests ({payouts.length})
                </h2>
              </div>
              {payouts.length === 0 ? (
                <p className="p-8 text-center text-xs text-slate-500">
                  No withdrawal requests yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                      <tr>
                        <th className="px-4 py-3">Teacher</th>
                        <th className="px-4 py-3">Amount</th>
                        <th className="px-4 py-3">Payout Account</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {payouts.map((w) => (
                        <tr key={w.id}>
                          <td className="px-4 py-3">
                            <div className="font-bold text-slate-900">
                              {w.userName}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              @{w.userUsername} •{" "}
                              {new Date(w.createdAt).toLocaleDateString()}
                            </div>
                          </td>
                          <td className="px-4 py-3 font-extrabold text-emerald-800">
                            Rs. {w.amountPkr.toLocaleString()}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-800">
                              {w.method} — {w.accountTitle}
                            </div>
                            <div className="font-mono text-[11px] text-slate-600">
                              {w.accountNumber}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={
                                w.status === "paid"
                                  ? "rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800"
                                  : w.status === "rejected"
                                    ? "rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-800"
                                    : "rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800"
                              }
                            >
                              {w.status}
                            </span>
                            {w.transactionRef && (
                              <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                                Ref: {w.transactionRef}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {w.status === "pending" ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={busyId === w.id}
                                  onClick={() => handleProcessPayout(w, "paid")}
                                  className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                                >
                                  Mark Paid
                                </button>
                                <button
                                  type="button"
                                  disabled={busyId === w.id}
                                  onClick={() =>
                                    handleProcessPayout(w, "reject")
                                  }
                                  className="rounded-lg bg-rose-50 border border-rose-200 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                                >
                                  Reject &amp; Refund
                                </button>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-400">
                                Processed
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Referral Leaderboard */}
            <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2">
                <Gift className="h-4 w-4 text-indigo-600" />
                <h2 className="text-sm font-bold text-slate-900">
                  Referral Network &amp; Earnings Leaderboard
                </h2>
              </div>
              {referralLeaders.length === 0 ? (
                <p className="p-8 text-center text-xs text-slate-500">
                  No referrals recorded yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                      <tr>
                        <th className="px-4 py-3">Referrer</th>
                        <th className="px-4 py-3">Code</th>
                        <th className="px-4 py-3">L1 / L2 Refs</th>
                        <th className="px-4 py-3">Active Paid</th>
                        <th className="px-4 py-3">Total Earned</th>
                        <th className="px-4 py-3">Available Balance</th>
                        <th className="px-4 py-3">Withdrawn</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {referralLeaders.map(
                        ({ user: u, totalRefs, nestedRefsCount, activeRefs }) => (
                          <tr key={u.id}>
                            <td className="px-4 py-3 font-bold text-slate-900">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span>{u.fullName}</span>
                                {u.role === "partner" && (
                                  <span className="rounded bg-purple-100 px-1.5 py-0.5 text-[10px] font-extrabold text-purple-800">
                                    PARTNER {u.directCommissionPercent}%+{u.nestedCommissionPercent}%
                                  </span>
                                )}
                                <span className="font-normal text-slate-500">
                                  (@{u.username})
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-3 font-mono font-bold text-emerald-700">
                              {u.referralCode}
                            </td>
                            <td className="px-4 py-3 font-bold">
                              {totalRefs}{" "}
                              <span className="text-[11px] font-semibold text-indigo-700">
                                (+{nestedRefsCount} L2)
                              </span>
                            </td>
                          <td className="px-4 py-3 font-bold text-emerald-700">
                            {activeRefs}
                          </td>
                          <td className="px-4 py-3 font-extrabold text-slate-900">
                            Rs. {u.totalReferralEarned.toLocaleString()}
                          </td>
                          <td className="px-4 py-3 font-bold text-indigo-700">
                            Rs. {u.referralBalance.toLocaleString()}
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            Rs. {u.totalReferralWithdrawn.toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== TAB 5: SAAS SETTINGS ==================== */}
        {tab === "settings" && (
          <form
            onSubmit={handleSaveSettings}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6"
          >
            {/* Portal AI Services Hide / Unhide Controls */}
            {(() => {
              const svc = settingsForm.enabledServices || {
                aiHubEnabled: true,
                aiChatbot: true,
                aiVoiceCall: true,
                aiImageGenerator: true,
                aiVoiceNotes: true,
                aiStickerGifMaker: true,
              };
              const serviceItems: Array<{
                key: keyof typeof svc;
                title: string;
                desc: string;
              }> = [
                {
                  key: "aiHubEnabled",
                  title: "Master Switch: AI Services Hub",
                  desc: "Show or completely hide the AI Services portal & links for all teachers/partners",
                },
                {
                  key: "aiChatbot",
                  title: "AI Chatbot (ChatGPT-Style)",
                  desc: "Multi-turn English & Urdu AI chat with personas and image upload",
                },
                {
                  key: "aiVoiceCall",
                  title: "Live AI Voice Call (Call AI)",
                  desc: "Talk live to AI like calling ChatGPT with spoken voice responses",
                },
                {
                  key: "aiImageGenerator",
                  title: "AI Image Generator",
                  desc: "Generate photos, diagrams, posters, and 3D art from text prompts",
                },
                {
                  key: "aiVoiceNotes",
                  title: "Voice Notes (Record & Send Audio)",
                  desc: "Record audio messages in chat so AI listens and replies",
                },
                {
                  key: "aiStickerGifMaker",
                  title: "Stickers & Animated GIF Maker",
                  desc: "Create 512x512 WhatsApp stickers (PNG) and looping animated .GIFs",
                },
              ];

              return (
                <div className="lg:col-span-12 rounded-2xl border border-purple-200 bg-white p-5 shadow-2xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-extrabold text-slate-900">
                        Portal AI Services — Hide / Unhide Controls
                      </h2>
                      <p className="text-[11px] text-slate-500">
                        Instantly show or hide any AI service for Teachers &amp;
                        Partners. Changes apply immediately (Admin can still
                        preview hidden services).
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={savingSettings}
                        onClick={() =>
                          handleUpdateEnabledServices({
                            aiHubEnabled: true,
                            aiChatbot: true,
                            aiVoiceCall: true,
                            aiImageGenerator: true,
                            aiVoiceNotes: true,
                            aiStickerGifMaker: true,
                          })
                        }
                        className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100"
                      >
                        Unhide All
                      </button>
                      <button
                        type="button"
                        disabled={savingSettings}
                        onClick={() =>
                          handleUpdateEnabledServices({
                            aiHubEnabled: false,
                            aiChatbot: false,
                            aiVoiceCall: false,
                            aiImageGenerator: false,
                            aiVoiceNotes: false,
                            aiStickerGifMaker: false,
                          })
                        }
                        className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-1.5 text-[11px] font-bold text-rose-800 hover:bg-rose-100"
                      >
                        Hide All
                      </button>
                      <Link
                        href="/services"
                        className="rounded-lg bg-purple-700 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-purple-800"
                      >
                        Preview AI Hub
                      </Link>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {serviceItems.map((item) => {
                      const isOn = Boolean(svc[item.key]);
                      return (
                        <div
                          key={item.key}
                          className={
                            isOn
                              ? "rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 flex items-start justify-between gap-3"
                              : "rounded-xl border border-slate-200 bg-slate-50 p-3.5 flex items-start justify-between gap-3 opacity-80"
                          }
                        >
                          <div>
                            <div className="text-xs font-extrabold text-slate-900">
                              {item.title}
                            </div>
                            <p className="mt-0.5 text-[11px] text-slate-500 leading-snug">
                              {item.desc}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={savingSettings}
                            onClick={() =>
                              handleUpdateEnabledServices({
                                ...svc,
                                [item.key]: !isOn,
                              })
                            }
                            className={
                              isOn
                                ? "shrink-0 rounded-full bg-emerald-600 px-3 py-1 text-[10px] font-extrabold text-white hover:bg-emerald-700 transition"
                                : "shrink-0 rounded-full bg-slate-300 px-3 py-1 text-[10px] font-extrabold text-slate-700 hover:bg-slate-400 transition"
                            }
                          >
                            {isOn ? "VISIBLE" : "HIDDEN"}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
            {/* Pricing & Referral Rules */}
            <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs space-y-4">
              <h2 className="text-sm font-bold text-slate-900">
                All 5 Plans Pricing, Daily Limits &amp; Referral Commission
              </h2>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Individual Teacher Price (Rs.)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={settingsForm.accountPricePkr}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        accountPricePkr: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Individual Daily Limit (Papers/Day)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={settingsForm.teacherBasicDailyLimit}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        teacherBasicDailyLimit: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Teacher Premium Price (Rs.)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={settingsForm.teacherProPricePkr}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        teacherProPricePkr: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Teacher Premium Limit (Papers/Day)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={settingsForm.teacherProDailyLimit}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        teacherProDailyLimit: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-indigo-800 mb-1">
                    Academy / School Price (Rs.)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={settingsForm.academyStandardPricePkr}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        academyStandardPricePkr: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-indigo-200 px-3 py-2 text-xs font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-indigo-800 mb-1">
                    Academy Daily Limit (Papers/Day)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={settingsForm.academyStandardDailyLimit}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        academyStandardDailyLimit: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-indigo-200 px-3 py-2 text-xs font-bold text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-indigo-800 mb-1">
                    Academy Pro Price (Rs.)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={settingsForm.academyEnterprisePricePkr}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        academyEnterprisePricePkr: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-indigo-200 px-3 py-2 text-xs font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-indigo-800 mb-1">
                    Academy Pro Limit (Papers/Day)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={settingsForm.academyEnterpriseDailyLimit}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        academyEnterpriseDailyLimit: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-indigo-200 px-3 py-2 text-xs font-bold text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Subscription Duration (Days)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={settingsForm.subscriptionDays}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        subscriptionDays: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Direct Referral L1 (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={settingsForm.referralCommissionPercent}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        referralCommissionPercent: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-indigo-800 mb-1">
                    Teacher Nested L2 (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={settingsForm.nestedReferralCommissionPercent ?? 5}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        nestedReferralCommissionPercent: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-indigo-200 px-3 py-2 text-xs font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-purple-800 mb-1">
                    Partner Direct L1 (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={partnerDirectPct}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        partnerReferralCommissionPercent: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-purple-200 bg-purple-50/40 px-3 py-2 text-xs font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-purple-800 mb-1">
                    Partner Nested L2 (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={partnerNestedPct}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        partnerNestedReferralCommissionPercent: Number(
                          e.target.value
                        ),
                      })
                    }
                    className="w-full rounded-xl border border-purple-200 bg-purple-50/40 px-3 py-2 text-xs font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Free Signup Trial Papers (Default: 3)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={settingsForm.freeTrialPapers}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        freeTrialPapers: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-900"
                  />
                </div>
              </div>

              <div className="space-y-1.5 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-900">
                <div>
                  <strong>Teacher Referrer</strong> on Rs.{" "}
                  {settingsForm.accountPricePkr.toLocaleString()}:{" "}
                  <strong>
                    L1 = Rs. {previewCommission.toLocaleString()} (
                    {settingsForm.referralCommissionPercent}%)
                  </strong>
                  {" + "}
                  <strong>
                    L2 Nested = Rs. {previewNestedCommission.toLocaleString()} (
                    {settingsForm.nestedReferralCommissionPercent ?? 5}%)
                  </strong>{" "}
                  • Net Admin:{" "}
                  <strong>
                    Rs.{" "}
                    {(
                      settingsForm.accountPricePkr -
                      previewCommission -
                      previewNestedCommission
                    ).toLocaleString()}
                  </strong>
                  .
                </div>
                <div className="text-purple-900">
                  <strong>Partner Account</strong> on Rs.{" "}
                  {settingsForm.accountPricePkr.toLocaleString()}:{" "}
                  <strong>
                    L1 = Rs. {previewPartnerDirect.toLocaleString()} (
                    {partnerDirectPct}%)
                  </strong>
                  {" + "}
                  <strong>
                    L2 Nested = Rs. {previewPartnerNested.toLocaleString()} (
                    {partnerNestedPct}%)
                  </strong>
                  .
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Default Gemini AI Model
                </label>
                <select
                  value={settingsForm.defaultGeminiModel}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      defaultGeminiModel: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-900"
                >
                  {GEMINI_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Global Announcement Banner (Optional)
                </label>
                <input
                  type="text"
                  value={settingsForm.announcementBanner}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      announcementBanner: e.target.value,
                    })
                  }
                  placeholder="e.g. New 2026 PECTAA Smart Syllabus updated for 9th–12th!"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Main Admin Credentials
                </h3>
                <div>
              <label className="font-bold text-slate-700 block mb-1">
                Plan Tier *
              </label>
              <select
                value={manualPlanTier}
                onChange={(e) => {
                  const nextTier = e.target.value as PlanTier;
                  setManualPlanTier(nextTier);
                  const pl = getPlanByTier(nextTier, settingsForm);
                  setManualAmount(String(pl.pricePkr));
                }}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 font-semibold"
              >
                {getPaidPlans(settingsForm).map((pl) => (
                  <option key={pl.tier} value={pl.tier}>
                    {pl.name} — Rs. {pl.pricePkr.toLocaleString()} ({pl.dailyLimit}/day)
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Admin Username
                    </label>
                    <input
                      type="text"
                      value={adminUsernameUpdate}
                      onChange={(e) => setAdminUsernameUpdate(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      New Admin Password (leave blank to keep)
                    </label>
                    <input
                      type="password"
                      value={adminPasswordUpdate}
                      onChange={(e) => setAdminPasswordUpdate(e.target.value)}
                      placeholder="Min 6 characters"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Payment Receiving Accounts */}
            <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs space-y-4">
              <h2 className="text-sm font-bold text-slate-900">
                Payment Receiving Accounts (Shown to Teachers)
              </h2>

              <div>
              <label className="font-bold text-slate-700 block mb-1">
                Plan Tier *
              </label>
              <select
                value={manualPlanTier}
                onChange={(e) => {
                  const nextTier = e.target.value as PlanTier;
                  setManualPlanTier(nextTier);
                  const pl = getPlanByTier(nextTier, settingsForm);
                  setManualAmount(String(pl.pricePkr));
                }}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 font-semibold"
              >
                {getPaidPlans(settingsForm).map((pl) => (
                  <option key={pl.tier} value={pl.tier}>
                    {pl.name} — Rs. {pl.pricePkr.toLocaleString()} ({pl.dailyLimit}/day)
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    JazzCash Account Title
                  </label>
                  <input
                    type="text"
                    value={settingsForm.jazzCashTitle}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        jazzCashTitle: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    JazzCash Number
                  </label>
                  <input
                    type="text"
                    value={settingsForm.jazzCashNumber}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        jazzCashNumber: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono"
                  />
                </div>
              </div>

              <div>
              <label className="font-bold text-slate-700 block mb-1">
                Plan Tier *
              </label>
              <select
                value={manualPlanTier}
                onChange={(e) => {
                  const nextTier = e.target.value as PlanTier;
                  setManualPlanTier(nextTier);
                  const pl = getPlanByTier(nextTier, settingsForm);
                  setManualAmount(String(pl.pricePkr));
                }}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 font-semibold"
              >
                {getPaidPlans(settingsForm).map((pl) => (
                  <option key={pl.tier} value={pl.tier}>
                    {pl.name} — Rs. {pl.pricePkr.toLocaleString()} ({pl.dailyLimit}/day)
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    EasyPaisa Account Title
                  </label>
                  <input
                    type="text"
                    value={settingsForm.easyPaisaTitle}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        easyPaisaTitle: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    EasyPaisa Number
                  </label>
                  <input
                    type="text"
                    value={settingsForm.easyPaisaNumber}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        easyPaisaNumber: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono"
                  />
                </div>
              </div>

              <div>
              <label className="font-bold text-slate-700 block mb-1">
                Plan Tier *
              </label>
              <select
                value={manualPlanTier}
                onChange={(e) => {
                  const nextTier = e.target.value as PlanTier;
                  setManualPlanTier(nextTier);
                  const pl = getPlanByTier(nextTier, settingsForm);
                  setManualAmount(String(pl.pricePkr));
                }}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 font-semibold"
              >
                {getPaidPlans(settingsForm).map((pl) => (
                  <option key={pl.tier} value={pl.tier}>
                    {pl.name} — Rs. {pl.pricePkr.toLocaleString()} ({pl.dailyLimit}/day)
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Bank Name
                  </label>
                  <input
                    type="text"
                    value={settingsForm.bankName}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        bankName: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Bank Account Title
                  </label>
                  <input
                    type="text"
                    value={settingsForm.bankTitle}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        bankTitle: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Bank Account / IBAN
                </label>
                <input
                  type="text"
                  value={settingsForm.bankAccountIban}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      bankAccountIban: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Support WhatsApp Number
                </label>
                <input
                  type="text"
                  value={settingsForm.supportWhatsapp}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      supportWhatsapp: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono"
                />
              </div>

              <button
                type="submit"
                disabled={savingSettings}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-60 transition"
              >
                {savingSettings && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                Save All SaaS Settings
              </button>
            </div>
          </form>
        )}

        {/* ==================== TAB 6: AUDIT LOGS ==================== */}
        {tab === "logs" && (
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                Complete System Audit Log ({logs.length})
              </h2>
              <Link
                href="/admin/logs"
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800 transition"
              >
                <Activity className="h-3.5 w-3.5" />
                Open Full Login &amp; Paper Logs Page
              </Link>
            </div>
            <div className="divide-y divide-slate-100 max-h-[650px] overflow-y-auto">
              {logs.map((l) => (
                <div
                  key={l.id}
                  className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="inline-flex rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700 mr-2">
                      {l.action}
                    </span>
                    <strong className="text-slate-900">
                      @{l.actorUsername}
                    </strong>{" "}
                    <span className="text-slate-600">{l.details}</span>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {new Date(l.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* RECEIPT LIGHTBOX */}
      {receiptPreview && (
        <div
          onClick={() => setReceiptPreview(null)}
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl p-3 max-w-lg w-full space-y-2"
          >
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-bold text-slate-800">
                Payment Receipt Screenshot
              </span>
              <button
                type="button"
                onClick={() => setReceiptPreview(null)}
                className="p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={receiptPreview}
              alt="Payment receipt"
              className="w-full max-h-[75vh] object-contain rounded-xl border border-slate-200"
            />
          </div>
        </div>
      )}

      {/* CREATE USER MODAL */}
      {showCreateUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateUser}
            className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-3.5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {newURole === "partner"
                  ? `Create Partner Account (${partnerDirectPct}% Direct + ${partnerNestedPct}% Nested)`
                  : "Create Teacher / Partner / Admin Account"}
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateUser(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <input
                required
                placeholder="Full Name *"
                value={newUFullName}
                onChange={(e) => setNewUFullName(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                required
                placeholder="Username *"
                value={newUUsername}
                onChange={(e) => setNewUUsername(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                placeholder="Phone / WhatsApp"
                value={newUPhone}
                onChange={(e) => setNewUPhone(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                placeholder="Email"
                value={newUEmail}
                onChange={(e) => setNewUEmail(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                placeholder="School / Academy"
                value={newUSchool}
                onChange={(e) => setNewUSchool(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                placeholder="Referral Code Used (Optional)"
                value={newURefCode}
                onChange={(e) => setNewURefCode(e.target.value.toUpperCase())}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono uppercase"
              />
              <select
                value={newURole}
                onChange={(e) => setNewURole(e.target.value as UserRole)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
              >
                <option value="teacher">
                  Role: Teacher ({settingsForm.referralCommissionPercent}% +{" "}
                  {settingsForm.nestedReferralCommissionPercent ?? 5}%)
                </option>
                <option value="partner">
                  Role: Partner ({partnerDirectPct}% + {partnerNestedPct}%)
                </option>
                <option value="admin">Role: Admin</option>
              </select>
              <select
                value={newUStatus}
                onChange={(e) =>
                  setNewUStatus(e.target.value as SubscriptionStatus)
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
              >
                <option value="trial">Status: Free Trial</option>
                <option value="active">
                  Status: Active ({settingsForm.subscriptionDays}d)
                </option>
              </select>
              <select
                value={newUPlanTier}
                onChange={(e) => setNewUPlanTier(e.target.value as PlanTier)}
                className="col-span-2 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
              >
                <option value="free">Plan: Free Trial ({settingsForm.freeTrialPapers} papers)</option>
                <option value="teacher_basic">
                  Plan: Individual Teacher (Rs. {settingsForm.accountPricePkr} • {settingsForm.teacherBasicDailyLimit}/day)
                </option>
                <option value="teacher_pro">
                  Plan: Teacher Premium (Rs. {settingsForm.teacherProPricePkr} • {settingsForm.teacherProDailyLimit}/day)
                </option>
                <option value="academy_standard">
                  Plan: Academy / School (Rs. {settingsForm.academyStandardPricePkr} • {settingsForm.academyStandardDailyLimit}/day + Design)
                </option>
                <option value="academy_enterprise">
                  Plan: Academy Pro (Rs. {settingsForm.academyEnterprisePricePkr} • {settingsForm.academyEnterpriseDailyLimit}/day + Design)
                </option>
              </select>
            </div>
            <input
              required
              minLength={6}
              type="password"
              placeholder="Password (min 6 chars) *"
              value={newUPassword}
              onChange={(e) => setNewUPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={busyId === "create-user"}
              className="w-full rounded-xl bg-emerald-700 py-2.5 text-xs font-bold text-white hover:bg-emerald-800"
            >
              Create Account
            </button>
          </form>
        </div>
      )}

      {/* EDIT USER MODAL */}
      {editingUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveEditUser}
            className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-3.5 shadow-2xl my-8"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Edit User: @{editingUser.username}
              </h3>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-bold text-slate-600 block mb-0.5">
                  Full Name
                </label>
                <input
                  value={editForm.fullName}
                  onChange={(e) =>
                    setEditForm({ ...editForm, fullName: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-0.5">
                  Username
                </label>
                <input
                  value={editForm.username}
                  onChange={(e) =>
                    setEditForm({ ...editForm, username: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-0.5">
                  Phone
                </label>
                <input
                  value={editForm.phone}
                  onChange={(e) =>
                    setEditForm({ ...editForm, phone: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-0.5">
                  School / Academy
                </label>
                <input
                  value={editForm.schoolName}
                  onChange={(e) =>
                    setEditForm({ ...editForm, schoolName: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-0.5">
                  Referral Code
                </label>
                <input
                  value={editForm.referralCode}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      referralCode: e.target.value.toUpperCase(),
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono uppercase"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-0.5">
                  Role
                </label>
                <select
                  value={editForm.role}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      role: e.target.value as UserRole,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                >
                  <option value="teacher">
                    Teacher ({settingsForm.referralCommissionPercent}% +{" "}
                    {settingsForm.nestedReferralCommissionPercent ?? 5}%)
                  </option>
                  <option value="partner">
                    Partner ({partnerDirectPct}% + {partnerNestedPct}%)
                  </option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-0.5">
                  Plan Status
                </label>
                <select
                  value={editForm.subscriptionStatus}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      subscriptionStatus: e.target.value as SubscriptionStatus,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                >
                  <option value="trial">Free Trial</option>
                  <option value="active">Active Paid</option>
                  <option value="expired">Expired</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-0.5">
                  Plan Tier
                </label>
                <select
                  value={editForm.planTier}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      planTier: e.target.value as PlanTier,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                >
                  <option value="free">Free Trial</option>
                  <option value="teacher_basic">
                    Individual Teacher (Rs. {settingsForm.accountPricePkr} • {settingsForm.teacherBasicDailyLimit}/day)
                  </option>
                  <option value="teacher_pro">
                    Teacher Premium (Rs. {settingsForm.teacherProPricePkr} • {settingsForm.teacherProDailyLimit}/day)
                  </option>
                  <option value="academy_standard">
                    Academy / School (Rs. {settingsForm.academyStandardPricePkr} • {settingsForm.academyStandardDailyLimit}/day)
                  </option>
                  <option value="academy_enterprise">
                    Academy Pro (Rs. {settingsForm.academyEnterprisePricePkr} • {settingsForm.academyEnterpriseDailyLimit}/day)
                  </option>
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-0.5">
                  Subscription Expiry Date
                </label>
                <input
                  type="date"
                  value={editForm.subscriptionEndsAt}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      subscriptionEndsAt: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-0.5">
                  Daily Limit Override (blank = plan default)
                </label>
                <input
                  type="number"
                  min={0}
                  value={editForm.dailyLimitOverride}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      dailyLimitOverride: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-0.5">
                  Referral Balance (Rs.)
                </label>
                <input
                  type="number"
                  value={editForm.referralBalance}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      referralBalance: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-0.5">
                  Trial Papers Override (blank = global)
                </label>
                <input
                  type="number"
                  min={0}
                  value={editForm.trialLimitOverride}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      trialLimitOverride: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
              </div>
            </div>

            <div className="text-xs">
              <label className="font-bold text-slate-600 block mb-0.5">
                Reset Password (leave blank to keep current)
              </label>
              <input
                type="password"
                minLength={6}
                placeholder="Enter new password..."
                value={editForm.password}
                onChange={(e) =>
                  setEditForm({ ...editForm, password: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
              />
            </div>

            <div className="text-xs">
              <label className="font-bold text-slate-600 block mb-0.5">
                Admin Notes
              </label>
              <input
                value={editForm.notes}
                onChange={(e) =>
                  setEditForm({ ...editForm, notes: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
              />
            </div>

            <button
              type="submit"
              disabled={busyId === editingUser.id}
              className="w-full rounded-xl bg-slate-900 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
            >
              Save User Changes
            </button>
          </form>
        </div>
      )}

      {/* RECORD MANUAL PAYMENT MODAL */}
      {showManualPay && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleRecordManualPayment}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-3.5 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Record Manual Paid Activation
              </h3>
              <button
                type="button"
                onClick={() => setShowManualPay(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">
                Select Teacher *
              </label>
              <select
                required
                value={manualUserId}
                onChange={(e) => setManualUserId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              >
                <option value="">-- Choose Teacher --</option>
                {users
                  .filter((u) => u.role !== "admin")
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.fullName} (@{u.username})
                      {u.role === "partner" ? " [PARTNER]" : ""}
                      {u.referredByCode ? ` [Ref: ${u.referredByCode}]` : ""}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">
                Plan Tier *
              </label>
              <select
                value={manualPlanTier}
                onChange={(e) => {
                  const nextTier = e.target.value as PlanTier;
                  setManualPlanTier(nextTier);
                  const pl = getPlanByTier(nextTier, settingsForm);
                  setManualAmount(String(pl.pricePkr));
                }}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 font-semibold"
              >
                {getPaidPlans(settingsForm).map((pl) => (
                  <option key={pl.tier} value={pl.tier}>
                    {pl.name} — Rs. {pl.pricePkr.toLocaleString()} ({pl.dailyLimit}/day)
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Amount (Rs.)
                </label>
                <input
                  type="number"
                  required
                  value={manualAmount}
                  onChange={(e) => setManualAmount(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Days to Add
                </label>
                <input
                  type="number"
                  required
                  value={manualDays}
                  onChange={(e) => setManualDays(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Method
                </label>
                <select
                  value={manualMethod}
                  onChange={(e) =>
                    setManualMethod(e.target.value as PaymentMethod)
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                >
                  <option value="Cash / Manual">Cash / Manual</option>
                  <option value="JazzCash">JazzCash</option>
                  <option value="EasyPaisa">EasyPaisa</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Trx / Receipt Ref
                </label>
                <input
                  value={manualTrx}
                  onChange={(e) => setManualTrx(e.target.value)}
                  placeholder="Optional"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={manualCreditRef}
                onChange={(e) => setManualCreditRef(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600"
              />
              Auto-credit referral commission (Teacher{" "}
              {settingsForm.referralCommissionPercent}%/
              {settingsForm.nestedReferralCommissionPercent ?? 5}% • Partner{" "}
              {partnerDirectPct}%/{partnerNestedPct}%) if referred
            </label>

            <input
              placeholder="Admin Note (optional)"
              value={manualNote}
              onChange={(e) => setManualNote(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />

            <button
              type="submit"
              disabled={busyId === "manual-pay"}
              className="w-full rounded-xl bg-emerald-700 py-2.5 font-bold text-white hover:bg-emerald-800"
            >
              Approve &amp; Activate Account
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

