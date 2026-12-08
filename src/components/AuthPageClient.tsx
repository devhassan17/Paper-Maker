"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Gift,
  GraduationCap,
  Loader2,
  Lock,
  Phone,
  Building2,
  ShieldCheck,
  Sparkles,
  User,
  Mail,
} from "lucide-react";

interface AuthPageClientProps {
  mode: "login" | "signup";
}

interface PublicPlanInfo {
  accountPricePkr: number;
  subscriptionDays: number;
  referralCommissionPercent: number;
  nestedReferralCommissionPercent?: number;
  freeTrialPapers: number;
}

export function AuthPageClient({ mode }: AuthPageClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const refFromUrl = (searchParams.get("ref") || "").trim().toUpperCase();
  const planFromUrl = (searchParams.get("plan") || "").trim();

  const [plan, setPlan] = useState<PublicPlanInfo>({
    accountPricePkr: 1500,
    subscriptionDays: 30,
    referralCommissionPercent: 30,
    freeTrialPapers: 3,
  });

  // Login fields
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");

  // Signup fields
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [schoolName, setSchoolName] = useState("");
  const [referralCode, setReferralCode] = useState(refFromUrl);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then(
        (d: {
          authenticated?: boolean;
          user?: { role?: string } | null;
          settings?: PublicPlanInfo;
        }) => {
          if (!active) return;
          if (d.settings) {
            setPlan(d.settings);
          }
          if (d.authenticated && d.user) {
            router.replace(
              d.user.role === "admin"
                ? "/admin"
                : d.user.role === "partner"
                  ? "/dashboard"
                  : "/studio"
            );
          }
        }
      )
      .catch(() => { });
    return () => {
      active = false;
    };
  }, [router]);

  const commissionPkr = Math.round(
    (plan.accountPricePkr * plan.referralCommissionPercent) / 100
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const endpoint =
        mode === "login" ? "/api/auth/login" : "/api/auth/signup";
      const payload =
        mode === "login"
          ? { identifier, password }
          : {
            fullName,
            username,
            email,
            phone,
            schoolName,
            password,
            referralCode,
          };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        user?: { role?: string };
        error?: string;
      };

      if (!res.ok || !data.user) {
        setError(data.error || "Authentication failed.");
        return;
      }

      if (data.user.role === "admin") {
        router.push("/admin");
      } else if (data.user.role === "partner") {
        router.push("/dashboard");
      } else if (mode === "signup" && planFromUrl) {
        router.push(
          `/dashboard?tab=billing&plan=${encodeURIComponent(planFromUrl)}`
        );
      } else {
        router.push("/studio");
      }
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-emerald-950 to-slate-900 flex items-center justify-center px-3 py-5 sm:p-6">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden bg-white shadow-2xl border border-white/10">
        {/* LEFT HERO / SAAS VALUE PANEL (shown below form on mobile so users can sign in immediately) */}
        <div className="order-2 lg:order-1 lg:col-span-5 bg-gradient-to-br from-emerald-700 via-emerald-800 to-teal-900 p-5 sm:p-9 text-white flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-xs border border-white/20">
                <GraduationCap className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight">
                  BISE Paper Maker
                </h1>
                <p className="text-xs text-emerald-100">
                  Punjab Boards • 9th–12th New PECTAA & ALP
                </p>
              </div>
            </div>

            <h2 className="mt-7 text-2xl sm:text-3xl font-extrabold leading-tight">
              Generate Print-Ready Exam Papers in Seconds
            </h2>
            <p className="mt-3 text-sm text-emerald-100/90 leading-relaxed">
              English, Urdu & Bilingual board-pattern papers with PECTAA Smart
              Syllabus (ALP), English B / Urdu B, Answer Keys, Custom Logo
              Watermarks, and A4 PDF export.
            </p>

            {/* Pricing & Referral Highlights */}
            <div className="mt-7 space-y-3">
              <div className="rounded-2xl bg-white/10 border border-white/15 p-3.5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-200">
                  <Sparkles className="h-4 w-4" /> Free Trial on Signup
                </div>
                <p className="mt-1 text-sm font-semibold">
                  Try {plan.freeTrialPapers} Free AI Exam Papers immediately
                </p>
              </div>

              <div className="rounded-2xl bg-white/10 border border-white/15 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-200">
                    Teacher Pro Account
                  </span>
                  <span className="rounded-full bg-emerald-400/20 border border-emerald-300/30 px-2 py-0.5 text-[11px] font-bold text-emerald-100">
                    {plan.subscriptionDays} Days Unlimited
                  </span>
                </div>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-2xl font-extrabold">
                    Rs. {plan.accountPricePkr.toLocaleString()}
                  </span>
                  <span className="text-xs text-emerald-100/80">
                    / {plan.subscriptionDays} days (JazzCash / EasyPaisa)
                  </span>
                </div>
              </div>

              <div className="rounded-2xl bg-amber-400/15 border border-amber-300/30 p-3.5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-200">
                  <Gift className="h-4 w-4" /> Earn {plan.referralCommissionPercent}% Direct Commission
                </div>
                <p className="mt-1 text-sm font-semibold text-white">
                  Earn Rs. {commissionPkr.toLocaleString()}+ on every direct
                  referral who activates a plan — free to join, single-tier
                  direct sales only!
                </p>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-4 border-t border-white/15 flex items-center gap-2 text-xs text-emerald-100/80">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-300" />
            <span>
              Dedicated Teacher Portal &amp; Instant Referral Tracking included
            </span>
          </div>
        </div>

        {/* RIGHT FORM PANEL */}
        <div className="order-1 lg:order-2 lg:col-span-7 p-5 sm:p-10 flex flex-col justify-center">
          {/* Tab Switcher */}
          <div className="flex items-center justify-between gap-3 mb-6">
            <div>
              <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                {mode === "login"
                  ? "Sign In to Your Account"
                  : "Create Teacher Account"}
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                {mode === "login"
                  ? "Teachers & Main Admin can sign in with username or email."
                  : "Get your personal referral code and start your free trial."}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 mb-6 border border-slate-200">
            <Link
              href="/login"
              className={
                mode === "login"
                  ? "rounded-lg py-2 text-center text-xs sm:text-sm font-bold bg-white text-slate-900 shadow-xs"
                  : "rounded-lg py-2 text-center text-xs sm:text-sm font-semibold text-slate-600 hover:text-slate-900"
              }
            >
              Sign In
            </Link>
            <Link
              href={
                referralCode ? `/signup?ref=${encodeURIComponent(referralCode)}` : "/signup"
              }
              className={
                mode === "signup"
                  ? "rounded-lg py-2 text-center text-xs sm:text-sm font-bold bg-white text-slate-900 shadow-xs"
                  : "rounded-lg py-2 text-center text-xs sm:text-sm font-semibold text-slate-600 hover:text-slate-900"
              }
            >
              Create Account
            </Link>
          </div>

          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {mode === "signup" && refFromUrl && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>
                Referral code <strong>{refFromUrl}</strong> applied!
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "login" ? (
              <>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Username or Email
                  </label>
                  <div className="relative">
                    <User className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="e.g. teacher_username"
                      className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Full Name *
                    </label>
                    <div className="relative">
                      <User className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Muhammad Usman"
                        className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Username *
                    </label>
                    <input
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="e.g. usman_teacher"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      WhatsApp / Phone *
                    </label>
                    <div className="relative">
                      <Phone className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="0300-1234567"
                        className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Email (Optional)
                    </label>
                    <div className="relative">
                      <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="teacher@school.edu.pk"
                        className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      School / Academy Name
                    </label>
                    <div className="relative">
                      <Building2 className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={schoolName}
                        onChange={(e) => setSchoolName(e.target.value)}
                        placeholder="e.g. Unique Science Academy"
                        className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Referral Code (Optional)
                    </label>
                    <div className="relative">
                      <Gift className="h-4 w-4 text-emerald-600 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={referralCode}
                        onChange={(e) =>
                          setReferralCode(e.target.value.toUpperCase())
                        }
                        placeholder="e.g. TEACH482"
                        className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm uppercase font-mono text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Password (min 6 chars) *
                  </label>
                  <div className="relative">
                    <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create a secure password"
                      className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 px-4 py-3 text-sm font-bold text-white shadow-md hover:from-emerald-700 hover:to-teal-800 disabled:opacity-60 transition"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <span>
                    {mode === "login"
                      ? "Sign In"
                      : "Create Account & Start Free Trial"}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <p className="mt-4 text-center text-[11px] text-slate-400">
            By continuing, you agree to our{" "}
            <Link
              href="/terms"
              className="font-semibold text-slate-600 hover:text-emerald-700 underline"
            >
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link
              href="/privacy"
              className="font-semibold text-slate-600 hover:text-emerald-700 underline"
            >
              Privacy Policy
            </Link>
            . Independent software — not affiliated with BISE or PECTAA.
          </p>

          <p className="mt-3 text-center text-xs text-slate-500">
            {mode === "login" ? (
              <>
                New teacher?{" "}
                <Link
                  href="/signup"
                  className="font-bold text-emerald-700 hover:underline"
                >
                  Create a free trial account
                </Link>
              </>
            ) : (
              <>
                Already registered?{" "}
                <Link
                  href="/login"
                  className="font-bold text-emerald-700 hover:underline"
                >
                  Sign in here
                </Link>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
