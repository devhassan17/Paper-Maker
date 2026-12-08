"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  CreditCard,
  Gift,
  GraduationCap,
  Loader2,
  LogOut,
  Share2,
  Shield,
  Sparkles,
  Upload,
  User as UserIcon,
  Users,
  Wallet,
} from "lucide-react";
import { getPaidPlans, getPlanByTier, isValidPaidPlanTier } from "@/lib/plans";
import {
  AppSettings,
  PaymentMethod,
  PaymentRecord,
  PayoutRecord,
  PlanTier,
  PublicUser,
  RefereeSummary,
} from "@/types/saas";

type TeacherTab = "referrals" | "billing" | "payouts" | "profile";

interface DashboardResponse {
  user: PublicUser;
  settings: AppSettings;
  referees: RefereeSummary[];
  nestedReferees?: RefereeSummary[];
  payments: PaymentRecord[];
  payouts: PayoutRecord[];
}

export function TeacherDashboardClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get("tab") as TeacherTab) || "referrals";
  const initialPlanParam = (searchParams.get("plan") || "").trim();

  const [tab, setTab] = useState<TeacherTab>(
    ["referrals", "billing", "payouts", "profile"].includes(initialTab)
      ? initialTab
      : "referrals"
  );
  const [selectedPlanTier, setSelectedPlanTier] = useState<PlanTier>(
    isValidPaidPlanTier(initialPlanParam) ? initialPlanParam : "teacher_basic"
  );
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");

  // Payment Form
  const [payMethod, setPayMethod] = useState<PaymentMethod>("JazzCash");
  const [senderAccount, setSenderAccount] = useState("");
  const [transactionId, setTransactionId] = useState("");
  const [payNote, setPayNote] = useState("");
  const [receiptImage, setReceiptImage] = useState("");
  const [submittingPay, setSubmittingPay] = useState(false);

  // Payout Form
  const [payoutAmount, setPayoutAmount] = useState("");
  const [payoutMethod, setPayoutMethod] = useState<PaymentMethod>("JazzCash");
  const [payoutTitle, setPayoutTitle] = useState("");
  const [payoutNumber, setPayoutNumber] = useState("");
  const [submittingPayout, setSubmittingPayout] = useState(false);

  // Profile Form
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [schoolName, setSchoolName] = useState("");
  const [email, setEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((c) => (c === msg ? null : c));
    }, 3500);
  };

  const applyDashboardData = useCallback((json: DashboardResponse) => {
    setData(json);
    setFullName(json.user.fullName);
    setPhone(json.user.phone);
    setSchoolName(json.user.schoolName);
    setEmail(json.user.email);
    setSenderAccount((prev) => prev || json.user.phone || "");
    setPayoutTitle((prev) => prev || json.user.fullName || "");
    setPayoutNumber((prev) => prev || json.user.phone || "");
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/teacher/dashboard");
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      const json = (await res.json()) as DashboardResponse & { error?: string };
      if (!res.ok) {
        setError(json.error || "Failed to load dashboard.");
        return;
      }
      applyDashboardData(json);
    } catch {
      setError("Network error while loading your Teacher Portal.");
    } finally {
      setLoading(false);
    }
  }, [router, applyDashboardData]);

  useEffect(() => {
    let active = true;
    fetch("/api/teacher/dashboard")
      .then(async (res) => {
        if (!active) return;
        if (res.status === 401) {
          router.replace("/login");
          return;
        }
        const json = (await res.json()) as DashboardResponse & { error?: string };
        if (!active) return;
        setOrigin(window.location.origin);
        if (!res.ok) {
          setError(json.error || "Failed to load dashboard.");
        } else {
          applyDashboardData(json);
        }
      })
      .catch(() => {
        if (active) setError("Network error while loading your Teacher Portal.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [router, applyDashboardData]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const copyText = (text: string, label: string) => {
    navigator.clipboard?.writeText(text);
    showToast(`${label} copied!`);
  };

  const handleReceiptUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 700;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setReceiptImage(canvas.toDataURL("image/jpeg", 0.72));
      };
      if (typeof reader.result === "string") img.src = reader.result;
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingPay(true);
    setError(null);
    try {
      const res = await fetch("/api/teacher/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planTier: selectedPlanTier,
          method: payMethod,
          senderAccount,
          transactionId,
          receiptImage,
          note: payNote,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || "Could not submit payment.");
        return;
      }
      setTransactionId("");
      setPayNote("");
      setReceiptImage("");
      showToast("Payment proof submitted! Admin will approve & activate your account shortly.");
      await loadDashboard();
    } catch {
      setError("Network error while submitting payment.");
    } finally {
      setSubmittingPay(false);
    }
  };

  const handleRequestPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingPayout(true);
    setError(null);
    try {
      const res = await fetch("/api/teacher/payouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amountPkr: Number(payoutAmount),
          method: payoutMethod,
          accountTitle: payoutTitle,
          accountNumber: payoutNumber,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || "Could not submit withdrawal request.");
        return;
      }
      setPayoutAmount("");
      showToast("Withdrawal request submitted to Admin!");
      await loadDashboard();
    } catch {
      setError("Network error while requesting payout.");
    } finally {
      setSubmittingPayout(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          phone,
          schoolName,
          email,
          currentPassword: currentPassword || undefined,
          newPassword: newPassword || undefined,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || "Could not update profile.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      showToast("Profile updated successfully!");
      await loadDashboard();
    } catch {
      setError("Network error while updating profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  if (loading || !data) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
          Loading Teacher Portal...
        </div>
      </div>
    );
  }

  const { user, settings, referees, payments, payouts } = data;
  const nestedReferees = data.nestedReferees || [];
  const isPartner = user.role === "partner";
  const directPct =
    user.directCommissionPercent ??
    (isPartner
      ? (settings.partnerReferralCommissionPercent ?? 50)
      : settings.referralCommissionPercent);
  const nestedPct =
    user.nestedCommissionPercent ??
    (isPartner
      ? (settings.partnerNestedReferralCommissionPercent ?? 10)
      : (settings.nestedReferralCommissionPercent ?? 5));
  const referralLink = origin
    ? `${origin}/signup?ref=${user.referralCode}`
    : `/signup?ref=${user.referralCode}`;
  const commissionPerAccount = Math.round(
    (settings.accountPricePkr * directPct) / 100
  );
  const nestedPerAccount = Math.round(
    (settings.accountPricePkr * nestedPct) / 100
  );
  const activeRefereesCount = referees.filter(
    (r) => r.effectiveStatus === "active"
  ).length;
  const activeNestedCount = nestedReferees.filter(
    (r) => r.effectiveStatus === "active"
  ).length;

  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(
    `Assalam-o-Alaikum! Create BISE Lahore & Punjab Board AI Exam Papers (9th–12th New PECTAA + ALP, English/Urdu/Bilingual, A4 PDF) with BISE Paper Maker.\n\nSign up using my Referral Code: ${user.referralCode}\nLink: ${referralLink}`
  )}`;

  return (
    <div className="min-h-screen bg-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto max-w-6xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-xs">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-bold text-slate-900">
                  {isPartner ? "Partner Portal" : "Teacher Portal"}
                </h1>
                {isPartner && (
                  <span className="rounded-full bg-purple-100 px-2.5 py-0.5 text-[10px] font-extrabold text-purple-800 ring-1 ring-purple-200">
                    OFFICIAL PARTNER • {directPct}% + {nestedPct}%
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                {user.fullName} (@{user.username}) • Code:{" "}
                <strong className="font-mono text-emerald-700">
                  {user.referralCode}
                </strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {(settings.enabledServices?.aiHubEnabled || user.role === "admin") && (
              <Link
                href="/services"
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-3 py-1.5 text-xs font-bold text-white hover:opacity-95 transition shadow-2xs"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>AI Services</span>
              </Link>
            )}
            <Link
              href="/papers"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition"
            >
              <span>My Papers</span>
            </Link>
            <Link
              href="/studio"
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800 transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Paper Studio</span>
            </Link>
            {user.role === "admin" && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700 transition"
              >
                <Shield className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Main Admin</span>
              </Link>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 space-y-6">
        {settings.announcementBanner && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-900 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-600 shrink-0" />
            <span>{settings.announcementBanner}</span>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {toast && (
          <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xl">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            {toast}
          </div>
        )}

        {/* TOP KPI CARDS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Account Status
            </div>
            <div className="mt-1.5 flex items-center justify-between">
              <span
                className={
                  user.effectiveStatus === "active"
                    ? "inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800"
                    : user.effectiveStatus === "trial"
                      ? "inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800"
                      : "inline-flex items-center rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-800"
                }
              >
                {user.role === "admin"
                  ? "Main Admin"
                  : user.effectiveStatus === "active"
                    ? `${user.planLabel} (${user.daysLeft}d left)`
                    : user.effectiveStatus === "trial"
                      ? `Free Trial (${user.trialRemaining}/${user.trialLimit} left)`
                      : user.effectiveStatus === "suspended"
                        ? "Suspended"
                        : "Expired"}
              </span>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              {user.effectiveStatus === "active" && user.role !== "admin"
                ? `Today: ${user.papersToday}/${user.dailyLimit} papers • Total: ${user.papersGenerated}`
                : `${user.papersGenerated} AI papers generated`}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              My Referral Network
            </div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900">
              {referees.length + nestedReferees.length}
            </div>
            <p className="mt-1 text-xs text-emerald-700 font-semibold">
              L1 Direct: {referees.length} ({activeRefereesCount} paid) • L2 Nested:{" "}
              {nestedReferees.length} ({activeNestedCount} paid)
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 shadow-2xs">
            <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              Available Referral Balance
            </div>
            <div className="mt-1 text-2xl font-extrabold text-emerald-900">
              Rs. {user.referralBalance.toLocaleString()}
            </div>
            <p className="mt-1 text-xs text-emerald-800">
              Ready to withdraw via JazzCash / EasyPaisa
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Total Commission Earned
            </div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900">
              Rs. {user.totalReferralEarned.toLocaleString()}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Withdrawn: Rs. {user.totalReferralWithdrawn.toLocaleString()}
            </p>
          </div>
        </div>

        {/* AI SERVICES QUICK LAUNCH (RESPECTS ADMIN HIDE/UNHIDE) */}
        {(() => {
          const svc = settings.enabledServices;
          const isAdmin = user.role === "admin";
          if (!isAdmin && !svc?.aiHubEnabled) return null;
          const quickCards = [
            {
              show: isAdmin || svc?.aiChatbot,
              title: "AI Chatbot",
              subtitle: "Chat like ChatGPT (EN/Urdu)",
              href: "/services?tab=chat",
              badge: "Chat",
              color: "border-emerald-200 bg-emerald-50/70 text-emerald-900",
            },
            {
              show: isAdmin || svc?.aiVoiceCall,
              title: "Call AI Live",
              subtitle: "Hands-free voice conversation",
              href: "/services?tab=call",
              badge: "Voice Call",
              color: "border-indigo-200 bg-indigo-50/70 text-indigo-900",
            },
            {
              show: isAdmin || svc?.aiVoiceNotes,
              title: "Voice Notes AI",
              subtitle: "Record & send voice messages",
              href: "/services?tab=chat",
              badge: "Audio",
              color: "border-rose-200 bg-rose-50/70 text-rose-900",
            },
            {
              show: isAdmin || svc?.aiImageGenerator,
              title: "Image Generator",
              subtitle: "Create photos, art & diagrams",
              href: "/services?tab=images",
              badge: "Images",
              color: "border-amber-200 bg-amber-50/70 text-amber-900",
            },
            {
              show: isAdmin || svc?.aiStickerGifMaker,
              title: "Stickers & GIFs",
              subtitle: "WhatsApp stickers & .GIFs",
              href: "/services?tab=stickers",
              badge: "Creative",
              color: "border-purple-200 bg-purple-50/70 text-purple-900",
            },
          ].filter((c) => c.show);

          if (quickCards.length === 0) return null;

          return (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-purple-600" />
                  <h2 className="text-xs sm:text-sm font-extrabold text-slate-900">
                    Portal AI Services
                  </h2>
                </div>
                <Link
                  href="/services"
                  className="text-xs font-bold text-indigo-700 hover:underline"
                >
                  Open Full AI Hub →
                </Link>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                {quickCards.map((c) => (
                  <Link
                    key={c.title}
                    href={c.href}
                    className={`rounded-xl border p-3 transition hover:shadow-sm ${c.color}`}
                  >
                    <span className="inline-block rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-extrabold">
                      {c.badge}
                    </span>
                    <div className="mt-1.5 text-xs font-extrabold">
                      {c.title}
                    </div>
                    <div className="text-[10px] opacity-80">{c.subtitle}</div>
                  </Link>
                ))}
              </div>
            </div>
          );
        })()}

        {/* NAVIGATION TABS */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          {(
            [
              { id: "referrals", label: "Referral Code & Referees", icon: Gift },
              {
                id: "billing",
                label: `Upgrade / Billing (Rs. ${settings.accountPricePkr.toLocaleString()})`,
                icon: CreditCard,
              },
              { id: "payouts", label: "Withdraw Earnings", icon: Wallet },
              { id: "profile", label: "Profile & Password", icon: UserIcon },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={
                  active
                    ? "inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition"
                    : "inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                }
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: REFERRALS & REFEREES */}
        {tab === "referrals" && (
          <div className="space-y-5">
            {/* Referral Code Banner */}
            <div
              className={
                isPartner
                  ? "rounded-2xl bg-gradient-to-r from-purple-700 via-indigo-800 to-emerald-800 p-6 text-white shadow-md"
                  : "rounded-2xl bg-gradient-to-r from-emerald-700 via-emerald-800 to-teal-800 p-6 text-white shadow-md"
              }
            >
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
                <div>
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider">
                    <Gift className="h-3.5 w-3.5 text-amber-300" />
                    {isPartner ? "Official Partner Rate: " : ""}
                    Earn {directPct}% Direct + {nestedPct}% Nested (Level 2)
                  </div>
                  <h2 className="mt-3 text-xl font-extrabold">
                    {isPartner
                      ? "Your Official Partner Referral Code"
                      : "Your Personal Referral Code"}
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-emerald-100 max-w-xl">
                    Share your code or link with fellow teachers and academies.
                    Earn{" "}
                    <strong>
                      {directPct}% (Rs.{" "}
                      {commissionPerAccount.toLocaleString()}+)
                    </strong>{" "}
                    on every direct referral, PLUS{" "}
                    <strong>
                      {nestedPct}% (Rs. {nestedPerAccount.toLocaleString()}+)
                    </strong>{" "}
                    nested bonus whenever your referees invite others!
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <div className="rounded-xl bg-white/15 border border-white/25 px-4 py-2.5 text-center">
                    <div className="text-[10px] uppercase tracking-widest text-emerald-200">
                      Referral Code
                    </div>
                    <div className="text-xl font-mono font-black tracking-wider">
                      {user.referralCode}
                    </div>
                  </div>
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        copyText(user.referralCode, "Referral code")
                      }
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-50 transition"
                    >
                      <Copy className="h-3.5 w-3.5" /> Copy Code
                    </button>
                    <button
                      type="button"
                      onClick={() => copyText(referralLink, "Referral link")}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-950/60 border border-white/20 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-950/80 transition"
                    >
                      <Copy className="h-3.5 w-3.5" /> Copy Link
                    </button>
                  </div>
                  <a
                    href={whatsappShareUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-amber-300 transition"
                  >
                    <Share2 className="h-4 w-4" /> Share on WhatsApp
                  </a>
                </div>
              </div>

              <div className="mt-4 rounded-xl bg-black/20 px-3 py-2 text-xs font-mono text-emerald-100 break-all">
                {referralLink}
              </div>
            </div>

            {/* Referees Table */}
            <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-emerald-700" />
                  <h3 className="text-sm font-bold text-slate-900">
                    Level 1 — Direct Referees ({referees.length}) • {directPct}%
                    Commission
                  </h3>
                </div>
                <span className="text-xs text-slate-500">
                  Teachers who joined using your code
                </span>
              </div>

              {referees.length === 0 ? (
                <div className="p-10 text-center">
                  <Gift className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-700">
                    No referees yet
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Share your referral code{" "}
                    <strong className="font-mono text-emerald-700">
                      {user.referralCode}
                    </strong>{" "}
                    to start earning Rs. {commissionPerAccount.toLocaleString()}{" "}
                    per activation.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                      <tr>
                        <th className="px-4 py-3">Teacher</th>
                        <th className="px-4 py-3">School / Academy</th>
                        <th className="px-4 py-3">Joined</th>
                        <th className="px-4 py-3">Account Status</th>
                        <th className="px-4 py-3 text-right">
                          Commission Earned
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {referees.map((ref) => (
                        <tr key={ref.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <div className="font-bold text-slate-900">
                              {ref.fullName}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              @{ref.username}
                              {ref.phone ? ` • ${ref.phone}` : ""}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {ref.schoolName || "—"}
                          </td>
                          <td className="px-4 py-3 text-slate-500">
                            {new Date(ref.createdAt).toLocaleDateString()}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={
                                ref.effectiveStatus === "active"
                                  ? "inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800"
                                  : ref.effectiveStatus === "trial"
                                    ? "inline-flex rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800"
                                    : "inline-flex rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-bold text-slate-700"
                              }
                            >
                              {ref.effectiveStatus === "active"
                                ? "Paid Active"
                                : ref.effectiveStatus === "trial"
                                  ? "Free Trial"
                                  : ref.effectiveStatus}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-bold text-emerald-700">
                            {ref.commissionEarnedFromUser > 0
                              ? `Rs. ${ref.commissionEarnedFromUser.toLocaleString()}`
                              : "Pending payment"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Level 2 Nested Referees Table (5% Bonus) */}
            <div className="rounded-2xl border border-indigo-200 bg-white shadow-2xs overflow-hidden">
              <div className="px-5 py-4 border-b border-indigo-100 bg-indigo-50/50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Gift className="h-4 w-4 text-indigo-700" />
                  <h3 className="text-sm font-bold text-indigo-950">
                    Level 2 — Nested Referees ({nestedReferees.length}) •{" "}
                    {nestedPct}% Commission
                  </h3>
                </div>
                <span className="text-xs text-indigo-700">
                  Teachers invited by your direct referees
                </span>
              </div>

              {nestedReferees.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  No Level-2 nested referees yet. When any teacher you invited
                  shares their code with others, you automatically earn{" "}
                  <strong className="text-indigo-700">{nestedPct}%</strong> on
                  all their paid activations!
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                      <tr>
                        <th className="px-4 py-3">Nested Referee (L2)</th>
                        <th className="px-4 py-3">Invited Via (L1)</th>
                        <th className="px-4 py-3">Joined</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">
                          {nestedPct}% Commission Earned
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {nestedReferees.map((ref) => (
                        <tr key={ref.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <div className="font-bold text-slate-900">
                              {ref.fullName}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              @{ref.username}
                              {ref.schoolName ? ` • ${ref.schoolName}` : ""}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-indigo-700 font-semibold">
                            {ref.referredViaName || "Direct Referee"}{" "}
                            {ref.referredViaUsername && (
                              <span className="text-[11px] text-slate-500 font-normal">
                                (@{ref.referredViaUsername})
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-slate-500">
                            {new Date(ref.createdAt).toLocaleDateString()}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={
                                ref.effectiveStatus === "active"
                                  ? "inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800"
                                  : ref.effectiveStatus === "trial"
                                    ? "inline-flex rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800"
                                    : "inline-flex rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-bold text-slate-700"
                              }
                            >
                              {ref.effectiveStatus === "active"
                                ? "Paid Active"
                                : ref.effectiveStatus === "trial"
                                  ? "Free Trial"
                                  : ref.effectiveStatus}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-bold text-indigo-700">
                            {ref.commissionEarnedFromUser > 0
                              ? `Rs. ${ref.commissionEarnedFromUser.toLocaleString()}`
                              : "Pending payment"}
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

        {/* TAB 2: BILLING & UPGRADE */}
        {tab === "billing" && (() => {
          const paidPlans = getPaidPlans(settings);
          const chosenPlan = getPlanByTier(selectedPlanTier, settings);
          return (
          <div className="space-y-6">
            {/* Step 1: Choose Plan Tier */}
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 mb-3">
                1. Choose Your Teacher or Academy Plan ({settings.subscriptionDays} Days)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {paidPlans.map((pl) => {
                  const selected = pl.tier === selectedPlanTier;
                  return (
                    <button
                      key={pl.tier}
                      type="button"
                      onClick={() => setSelectedPlanTier(pl.tier)}
                      className={
                        selected
                          ? "text-left rounded-2xl border-2 border-emerald-600 bg-emerald-50/70 p-4 shadow-sm transition"
                          : "text-left rounded-2xl border border-slate-200 bg-white p-4 hover:border-emerald-300 transition"
                      }
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                          {pl.audience}
                        </span>
                        {pl.hasCustomDesign && (
                          <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[9px] font-extrabold text-indigo-800">
                            Own Design
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-sm font-extrabold text-slate-900">
                        {pl.name}
                      </div>
                      <div className="mt-1.5 text-xl font-black text-slate-900">
                        Rs. {pl.pricePkr.toLocaleString()}
                        <span className="text-[11px] font-medium text-slate-500">
                          {" "}/ mo
                        </span>
                      </div>
                      <div className="mt-1.5 text-xs font-bold text-emerald-700">
                        {pl.dailyLimit} AI Papers / Day
                      </div>
                      {pl.hasCustomDesign && (
                        <div className="mt-0.5 text-[10px] text-indigo-700 font-semibold">
                          + Custom Academy Paper Layout &amp; Footer
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Payment Instructions */}
            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                    {chosenPlan.name}
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                    {chosenPlan.dailyLimit} Papers / Day
                  </span>
                </div>
                <div className="mt-2 text-3xl font-black text-slate-900">
                  Rs. {chosenPlan.pricePkr.toLocaleString()}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Send Rs. {chosenPlan.pricePkr.toLocaleString()} to any
                  official account below and submit your Transaction ID (Trx ID)
                  for quick activation.
                </p>

                <div className="mt-4 space-y-3">
                  <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-rose-800">
                        JazzCash
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          copyText(settings.jazzCashNumber, "JazzCash number")
                        }
                        className="text-[11px] font-bold text-rose-700 hover:underline inline-flex items-center gap-1"
                      >
                        <Copy className="h-3 w-3" /> Copy
                      </button>
                    </div>
                    <div className="mt-1 text-sm font-mono font-bold text-slate-900">
                      {settings.jazzCashNumber}
                    </div>
                    <div className="text-[11px] text-slate-600">
                      Title: {settings.jazzCashTitle}
                    </div>
                  </div>

                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-emerald-800">
                        EasyPaisa
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          copyText(settings.easyPaisaNumber, "EasyPaisa number")
                        }
                        className="text-[11px] font-bold text-emerald-700 hover:underline inline-flex items-center gap-1"
                      >
                        <Copy className="h-3 w-3" /> Copy
                      </button>
                    </div>
                    <div className="mt-1 text-sm font-mono font-bold text-slate-900">
                      {settings.easyPaisaNumber}
                    </div>
                    <div className="text-[11px] text-slate-600">
                      Title: {settings.easyPaisaTitle}
                    </div>
                  </div>

                  {settings.bankAccountIban && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-slate-800">
                          {settings.bankName || "Bank Transfer"}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            copyText(settings.bankAccountIban, "Bank IBAN")
                          }
                          className="text-[11px] font-bold text-slate-700 hover:underline inline-flex items-center gap-1"
                        >
                          <Copy className="h-3 w-3" /> Copy
                        </button>
                      </div>
                      <div className="mt-1 text-xs font-mono font-bold text-slate-900 break-all">
                        {settings.bankAccountIban}
                      </div>
                      <div className="text-[11px] text-slate-600">
                        Title: {settings.bankTitle}
                      </div>
                    </div>
                  )}
                </div>

                {settings.supportWhatsapp && (
                  <p className="mt-4 text-[11px] text-slate-500">
                    Need help? WhatsApp Support:{" "}
                    <strong className="text-slate-800">
                      {settings.supportWhatsapp}
                    </strong>
                  </p>
                )}
              </div>
            </div>

            {/* Right: Submit Payment Proof Form + History */}
            <div className="lg:col-span-7 space-y-5">
              <form
                onSubmit={handleSubmitPayment}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4"
              >
                <h3 className="text-sm font-bold text-slate-900">
                  2. Submit Rs. {chosenPlan.pricePkr.toLocaleString()} Payment
                  Proof ({chosenPlan.name})
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Payment Method
                    </label>
                    <select
                      value={payMethod}
                      onChange={(e) =>
                        setPayMethod(e.target.value as PaymentMethod)
                      }
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-900"
                    >
                      <option value="JazzCash">JazzCash</option>
                      <option value="EasyPaisa">EasyPaisa</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Your Sender Phone / Account *
                    </label>
                    <input
                      type="text"
                      required
                      value={senderAccount}
                      onChange={(e) => setSenderAccount(e.target.value)}
                      placeholder="03XX-XXXXXXX"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Transaction ID (Trx ID / TID) *
                    </label>
                    <input
                      type="text"
                      required
                      value={transactionId}
                      onChange={(e) => setTransactionId(e.target.value)}
                      placeholder="e.g. 12345678901"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Receipt Screenshot (Optional)
                    </label>
                    <label className="flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600 hover:border-emerald-500 cursor-pointer">
                      <Upload className="h-3.5 w-3.5" />
                      <span>
                        {receiptImage ? "Screenshot Attached ✓" : "Upload Image"}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleReceiptUpload}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Note (Optional)
                  </label>
                  <input
                    type="text"
                    value={payNote}
                    onChange={(e) => setPayNote(e.target.value)}
                    placeholder="Any note for admin..."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingPay}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-60 transition"
                >
                  {submittingPay && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  Submit Payment for Approval
                </button>
              </form>

              {/* My Payment History */}
              <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
                <div className="px-5 py-3.5 border-b border-slate-200">
                  <h3 className="text-sm font-bold text-slate-900">
                    My Payment History ({payments.length})
                  </h3>
                </div>
                {payments.length === 0 ? (
                  <p className="p-6 text-center text-xs text-slate-500">
                    No payments submitted yet.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {payments.map((p) => (
                      <div
                        key={p.id}
                        className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <div className="font-bold text-slate-900">
                            Rs. {p.amountPkr.toLocaleString()} •{" "}
                            {getPlanByTier(p.planTier, settings).shortName} •{" "}
                            {p.method}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Trx: <span className="font-mono">{p.transactionId}</span>{" "}
                            • {new Date(p.createdAt).toLocaleDateString()}
                          </div>
                          {p.adminNote && (
                            <div className="text-[11px] text-slate-600 mt-0.5">
                              Admin: {p.adminNote}
                            </div>
                          )}
                        </div>
                        <span
                          className={
                            p.status === "approved"
                              ? "rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800"
                              : p.status === "rejected"
                                ? "rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-800"
                                : "rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800"
                          }
                        >
                          {p.status === "approved"
                            ? "Approved"
                            : p.status === "rejected"
                              ? "Rejected"
                              : "Pending Approval"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
          </div>
          );
        })()}

        {/* TAB 3: PAYOUTS */}
        {tab === "payouts" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleRequestPayout}
              className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4 h-fit"
            >
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Withdraw Referral Earnings
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Available Balance:{" "}
                  <strong className="text-emerald-700">
                    Rs. {user.referralBalance.toLocaleString()}
                  </strong>
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Amount (Rs.) *
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={user.referralBalance || undefined}
                  value={payoutAmount}
                  onChange={(e) => setPayoutAmount(e.target.value)}
                  placeholder={`Max ${user.referralBalance}`}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Receive Via
                </label>
                <select
                  value={payoutMethod}
                  onChange={(e) =>
                    setPayoutMethod(e.target.value as PaymentMethod)
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-900"
                >
                  <option value="JazzCash">JazzCash</option>
                  <option value="EasyPaisa">EasyPaisa</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Account Title *
                </label>
                <input
                  type="text"
                  required
                  value={payoutTitle}
                  onChange={(e) => setPayoutTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Account Number / IBAN *
                </label>
                <input
                  type="text"
                  required
                  value={payoutNumber}
                  onChange={(e) => setPayoutNumber(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono text-slate-900"
                />
              </div>

              <button
                type="submit"
                disabled={submittingPayout || user.referralBalance <= 0}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50 transition"
              >
                {submittingPayout && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                Request Withdrawal
              </button>
            </form>

            <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
              <div className="px-5 py-3.5 border-b border-slate-200">
                <h3 className="text-sm font-bold text-slate-900">
                  Withdrawal Requests ({payouts.length})
                </h3>
              </div>
              {payouts.length === 0 ? (
                <p className="p-8 text-center text-xs text-slate-500">
                  No withdrawal requests yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {payouts.map((w) => (
                    <div
                      key={w.id}
                      className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-bold text-slate-900">
                          Rs. {w.amountPkr.toLocaleString()} • {w.method}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {w.accountTitle} ({w.accountNumber}) •{" "}
                          {new Date(w.createdAt).toLocaleDateString()}
                        </div>
                        {w.transactionRef && (
                          <div className="text-[11px] text-emerald-700 font-mono">
                            Ref: {w.transactionRef}
                          </div>
                        )}
                      </div>
                      <span
                        className={
                          w.status === "paid"
                            ? "rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800"
                            : w.status === "rejected"
                              ? "rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-800"
                              : "rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800"
                        }
                      >
                        {w.status === "paid"
                          ? "Paid"
                          : w.status === "rejected"
                            ? "Rejected (Refunded)"
                            : "Pending"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: PROFILE */}
        {tab === "profile" && (
          <form
            onSubmit={handleSaveProfile}
            className="max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs space-y-4"
          >
            <h3 className="text-sm font-bold text-slate-900">
              Teacher Profile &amp; Security
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Phone / WhatsApp
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  School / Academy
                </label>
                <input
                  type="text"
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Current Password (to change)
                </label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  New Password
                </label>
                <input
                  type="password"
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-60 transition"
            >
              {savingProfile && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save Changes
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
