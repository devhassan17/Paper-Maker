"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  FileCheck2,
  Gift,
  GraduationCap,
  Languages,
  LayoutDashboard,
  Palette,
  Printer,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { getPlanCatalog } from "@/lib/plans";
import { AppSettings, PublicUser } from "@/types/saas";

const FALLBACK_SETTINGS: AppSettings = {
  accountPricePkr: 1500,
  teacherProPricePkr: 3500,
  academyStandardPricePkr: 7500,
  academyEnterprisePricePkr: 15000,
  teacherBasicDailyLimit: 3,
  teacherProDailyLimit: 6,
  academyStandardDailyLimit: 10,
  academyEnterpriseDailyLimit: 25,
  subscriptionDays: 30,
  referralCommissionPercent: 30,
  nestedReferralCommissionPercent: 0,
  partnerReferralCommissionPercent: 50,
  partnerNestedReferralCommissionPercent: 0,
  freeTrialPapers: 3,
  jazzCashTitle: "",
  jazzCashNumber: "",
  easyPaisaTitle: "",
  easyPaisaNumber: "",
  bankName: "",
  bankTitle: "",
  bankAccountIban: "",
  supportWhatsapp: "",
  announcementBanner: "",
  defaultGeminiModel: "gemini-3.5-flash-lite",
  enabledServices: {
    aiHubEnabled: true,
    aiChatbot: true,
    aiVoiceCall: true,
    aiImageGenerator: true,
    aiVoiceNotes: true,
    aiStickerGifMaker: true,
  },
  updatedAt: "",
};

export function HomePageClient() {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [settings, setSettings] = useState<AppSettings>(FALLBACK_SETTINGS);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then(
        (d: {
          authenticated?: boolean;
          user?: PublicUser | null;
          settings?: Partial<AppSettings>;
        }) => {
          if (!active) return;
          if (d.authenticated && d.user) setUser(d.user);
          if (d.settings) {
            setSettings((prev) => ({ ...prev, ...d.settings }));
          }
        }
      )
      .catch(() => { });
    return () => {
      active = false;
    };
  }, []);

  const plans = getPlanCatalog(settings);
  const paidPlans = plans.filter((p) => p.tier !== "free");
  const commissionPct = settings.referralCommissionPercent;

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Announcement Banner */}
      {settings.announcementBanner && (
        <div className="bg-emerald-900 text-emerald-50 px-4 py-2 text-center text-xs font-semibold flex items-center justify-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-amber-300 shrink-0" />
          <span>{settings.announcementBanner}</span>
        </div>
      )}

      {/* NAVBAR */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-3 sm:px-6 py-3 flex items-center justify-between gap-2 sm:gap-4">
          <Link href="/" className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-sm">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-extrabold tracking-tight text-slate-900 truncate">
                BISE Paper Maker
              </div>
              <div className="hidden xs:block sm:block text-[10px] sm:text-[11px] font-medium text-slate-500 truncate">
                Punjab Boards • 9th–12th New PECTAA &amp; ALP
              </div>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-xs font-bold text-slate-600">
            <a href="#features" className="hover:text-emerald-700 transition">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-emerald-700 transition">
              How It Works
            </a>
            <a href="#pricing" className="hover:text-emerald-700 transition">
              Pricing &amp; Plans
            </a>
            <a href="#referrals" className="hover:text-emerald-700 transition">
              {commissionPct}% Referrals
            </a>
            <a href="#faq" className="hover:text-emerald-700 transition">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2">
            {user ? (
              <>
                <Link
                  href="/dashboard"
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
                >
                  <LayoutDashboard className="h-3.5 w-3.5 text-emerald-600" />
                  My Portal
                </Link>
                {user.role === "admin" && (
                  <Link
                    href="/admin"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-700 transition"
                  >
                    Main Admin
                  </Link>
                )}
                <Link
                  href="/studio"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 sm:px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 shadow-xs transition shrink-0"
                >
                  <span className="hidden sm:inline">Open Paper Studio</span>
                  <span className="sm:hidden">Studio</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
                >
                  Sign In
                </Link>
                <Link
                  href="/signup"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 px-4 py-2 text-xs font-bold text-white hover:from-emerald-700 hover:to-teal-800 shadow-sm transition"
                >
                  Start Free ({settings.freeTrialPapers} Papers)
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* HERO SECTION */}
      <section className="relative overflow-hidden bg-gradient-to-b from-emerald-50/70 via-white to-white pt-14 pb-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-4 py-1.5 text-xs font-bold text-emerald-800 shadow-2xs">
            <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
            Updated for 2025–2027 New PECTAA Books &amp; Official Smart Syllabus
            (ALP)
          </div>

          <h1 className="mx-auto mt-6 max-w-4xl text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-slate-900 leading-[1.1]">
            Make Board-Pattern Exam Papers in{" "}
            <span className="bg-gradient-to-r from-emerald-600 to-teal-600 bg-clip-text text-transparent">
              30 Seconds
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base sm:text-lg text-slate-600 leading-relaxed">
            Built specifically for Pakistani teachers, schools &amp; academies.
            Generate authentic <strong>BISE Lahore &amp; Punjab Board</strong>{" "}
            papers for <strong>9th, 10th, 11th, 12th &amp; 6th–8th</strong> in
            English, Nastaliq Urdu, or Bilingual — with instant A4 PDF &amp;
            separate Answer Keys.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={user ? "/studio" : "/signup"}
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-700 px-7 py-3.5 text-sm sm:text-base font-extrabold text-white shadow-lg shadow-emerald-600/20 hover:from-emerald-700 hover:to-teal-800 transition"
            >
              {user
                ? "Launch Paper Maker Studio"
                : `Free Signup — Generate ${settings.freeTrialPapers} Free Papers`}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#pricing"
              className="inline-flex items-center gap-2 rounded-2xl border border-slate-300 bg-white px-6 py-3.5 text-sm sm:text-base font-bold text-slate-800 hover:bg-slate-50 transition"
            >
              View Teacher &amp; Academy Plans
            </a>
          </div>

          {/* Quick Trust Highlights */}
          <div className="mx-auto mt-10 max-w-4xl grid grid-cols-2 sm:grid-cols-4 gap-3 text-left">
            {[
              {
                title: `${settings.freeTrialPapers} Free AI Papers`,
                sub: "No card needed on signup",
              },
              {
                title: "All 9 Punjab Boards",
                sub: "9th–12th Science, ICS & Arts",
              },
              {
                title: "Academy Branding",
                sub: "Own paper design & logo",
              },
              {
                title: `${commissionPct}% Direct Affiliate`,
                sub: "Single-tier direct sales only",
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs"
              >
                <div className="text-xs sm:text-sm font-extrabold text-slate-900">
                  {item.title}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {item.sub}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS (3 EASY STEPS) */}
      <section
        id="how-it-works"
        className="py-16 bg-slate-50 border-y border-slate-200/80"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto">
            <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
              Effortless Workflow
            </span>
            <h2 className="mt-2 text-2xl sm:text-3xl font-black text-slate-900">
              3 Simple Steps to a Print-Ready Exam Paper
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Designed so any teacher can make complete tests in under a minute
              with zero typing or Urdu formatting headaches.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                step: "01",
                icon: Zap,
                title: "Pick Class, Chapters & Quick Template",
                desc: "Choose 9th, 10th, 11th, 12th, or Middle class. Use 1-click templates (Chapter Test, Half-Book, Full Board) with PECTAA ALP excluded topics automatically skipped.",
              },
              {
                step: "02",
                icon: Palette,
                title: "Customize Medium, Book B & Branding",
                desc: "Switch between English, Nastaliq Urdu, or Bilingual side-by-side. Add English B / Urdu B grammar sections, your academy header, custom design style, and logo watermark.",
              },
              {
                step: "03",
                icon: Printer,
                title: "Edit Any Question & Export A4 PDF",
                desc: "Click any question to edit or regenerate with AI. Export a compact Paper Saver PDF, 2 Copies per A4 sheet (50% less paper), and a separate Teacher Answer Key PDF.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs"
                >
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="text-2xl font-black text-slate-200">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FEATURES GRID */}
      <section id="features" className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto">
            <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
              Complete Pakistani Curriculum Engine
            </span>
            <h2 className="mt-2 text-2xl sm:text-3xl font-black text-slate-900">
              Everything Teachers &amp; Academies Need
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              {
                icon: BookOpen,
                title: "New 2025–2027 PECTAA Books + ALP",
                desc: "Verified chapter-by-chapter syllabus for 9th, 10th, 11th & 12th (Physics, Chemistry, Biology, Math, Computer Science & Entrepreneurship, English, Urdu, Islamiat, Pak Studies, Tarjuma-tul-Quran, General Science & General Math).",
              },
              {
                icon: Languages,
                title: "True Nastaliq Urdu & Bilingual Papers",
                desc: "Crisp right-to-left Pakistani textbook Urdu for Urdu medium, Bilingual columns, and authentic Urdu script for English-B Urdu-to-English translation.",
              },
              {
                icon: FileCheck2,
                title: "English B & Urdu B Syllabus Checklists",
                desc: "Pick exact PTB Letters, Stories, Essays, Comprehension Passages, Tenses, Active/Passive, Direct/Indirect, Pair of Words, and Urdu Qawaid-o-Insha.",
              },
              {
                icon: Building2,
                title: "Custom Branded Design for Academies",
                desc: "Academy & School subscribers unlock custom branded exam paper layouts, centered logo watermarks, school headers, and custom footer branding.",
              },
              {
                icon: Printer,
                title: "Paper Saver & 2 Copies / A4 PDF",
                desc: "Keep printing costs minimal with clean standard readable fonts, tight margins, 2-column short questions, and 2-copies-per-A4 sheet with cut line.",
              },
              {
                icon: ShieldCheck,
                title: "Separate Answer Key & Marking Scheme",
                desc: "Students get a clean Question Paper PDF while teachers get an instant separate Answer Key PDF with solved MCQs, short answers, and translations.",
              },
            ].map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="rounded-2xl border border-slate-200 bg-white p-5 hover:border-emerald-300 transition shadow-2xs"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 mb-3.5">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                    {f.title}
                  </h3>
                  <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {f.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* PRICING SECTION — ALL 5 PLANS */}
      <section
        id="pricing"
        className="py-16 bg-slate-950 text-white border-y border-slate-800"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 px-3 py-1 text-xs font-bold text-emerald-300">
              Simple Monthly Plans in PKR
            </span>
            <h2 className="mt-3 text-3xl sm:text-4xl font-black">
              Start Free, Upgrade When Ready
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              Every new signup gets{" "}
              <strong className="text-white">
                {settings.freeTrialPapers} free AI exam papers
              </strong>
              . Upgrade anytime via JazzCash, EasyPaisa, or Bank Transfer.
            </p>
          </div>

          {/* Free Signup Callout */}
          <div className="mt-8 rounded-2xl border border-emerald-400/30 bg-emerald-950/50 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-emerald-500 px-2.5 py-0.5 text-[11px] font-extrabold text-slate-950">
                  FREE SIGNUP
                </span>
                <span className="text-base font-extrabold text-white">
                  Rs. 0 — Generate {settings.freeTrialPapers} Free Exam Papers
                </span>
              </div>
              <p className="mt-1 text-xs text-emerald-100/85">
                Try the full paper builder, New PECTAA syllabus, Nastaliq Urdu,
                A4 PDF export, and get your personal {commissionPct}% referral
                code immediately.
              </p>
            </div>
            <Link
              href={user ? "/studio" : "/signup"}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-emerald-400 transition shrink-0"
            >
              {user ? "Open Paper Studio" : "Create Free Account"}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {/* 4 Paid Tiers Grid */}
          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {paidPlans.map((plan) => {
              const isAcademy = plan.hasCustomDesign;
              return (
                <div
                  key={plan.tier}
                  className={
                    plan.popular
                      ? "rounded-2xl border-2 border-emerald-400 bg-slate-900 p-6 flex flex-col justify-between shadow-xl shadow-emerald-900/30 relative"
                      : isAcademy
                        ? "rounded-2xl border border-indigo-400/50 bg-gradient-to-b from-indigo-950/60 to-slate-900 p-6 flex flex-col justify-between"
                        : "rounded-2xl border border-slate-800 bg-slate-900 p-6 flex flex-col justify-between"
                  }
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={
                          isAcademy
                            ? "text-[11px] font-bold uppercase tracking-wider text-indigo-300"
                            : "text-[11px] font-bold uppercase tracking-wider text-emerald-300"
                        }
                      >
                        {plan.audience}
                      </span>
                      {plan.badge && (
                        <span
                          className={
                            plan.popular
                              ? "rounded-full bg-emerald-400 px-2 py-0.5 text-[10px] font-extrabold text-slate-950"
                              : isAcademy
                                ? "rounded-full bg-indigo-500/30 border border-indigo-400/40 px-2 py-0.5 text-[10px] font-bold text-indigo-200"
                                : "rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-200"
                          }
                        >
                          {plan.badge}
                        </span>
                      )}
                    </div>

                    <h3 className="mt-2 text-lg font-extrabold text-white">
                      {plan.name}
                    </h3>

                    <div className="mt-3 flex items-baseline gap-1">
                      <span className="text-3xl font-black text-white">
                        Rs. {plan.pricePkr.toLocaleString()}
                      </span>
                      <span className="text-xs text-slate-400">
                        / {settings.subscriptionDays}d
                      </span>
                    </div>

                    <div className="mt-3 rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-xs font-bold text-emerald-300">
                      Up to {plan.dailyLimit} AI Papers / Day
                    </div>

                    <p className="mt-3 text-xs text-slate-400">
                      {plan.description}
                    </p>

                    <ul className="mt-4 space-y-2 text-xs text-slate-200">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    href={
                      user
                        ? `/dashboard?tab=billing&plan=${plan.tier}`
                        : `/signup?plan=${plan.tier}`
                    }
                    className={
                      plan.popular
                        ? "mt-6 w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-emerald-400 transition"
                        : isAcademy
                          ? "mt-6 w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-500 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-indigo-400 transition"
                          : "mt-6 w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/10 border border-white/15 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/20 transition"
                    }
                  >
                    {user ? `Choose ${plan.shortName}` : `Get ${plan.shortName}`}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 30% REFERRAL EARNINGS SECTION */}
      <section id="referrals" className="py-16 bg-gradient-to-b from-amber-50/70 to-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="rounded-3xl border border-amber-200 bg-white p-7 sm:p-10 shadow-sm">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-5">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-900">
                  <Gift className="h-3.5 w-3.5" /> Direct Affiliate Program
                </div>
                <h2 className="mt-3 text-2xl sm:text-3xl font-black text-slate-900">
                  Earn {commissionPct}% Direct Commission on Every Referral
                </h2>
                <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
                  Every teacher receives a free Referral Code &amp; Link on
                  signup — no paid plan required. Earn{" "}
                  <strong>{commissionPct}% direct commission</strong> whenever a
                  teacher or academy you personally invite activates a paid
                  plan. Strictly single-tier direct sales only (no MLM or
                  multi-level chains).
                </p>
                <div className="mt-5">
                  <Link
                    href={user ? "/dashboard" : "/signup"}
                    className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-xs font-bold text-white hover:bg-slate-800 transition"
                  >
                    {user
                      ? "Open My Referral Dashboard"
                      : "Sign Up & Get Your Referral Code"}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {paidPlans.map((plan) => {
                  const earn = Math.round(
                    (plan.pricePkr * commissionPct) / 100
                  );
                  return (
                    <div
                      key={plan.tier}
                      className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4"
                    >
                      <div className="text-xs font-bold text-slate-500">
                        When your direct referee activates:
                      </div>
                      <div className="mt-0.5 text-sm font-extrabold text-slate-900">
                        {plan.name} (Rs. {plan.pricePkr.toLocaleString()})
                      </div>
                      <div className="mt-2 text-2xl font-black text-emerald-700">
                        Rs. {earn.toLocaleString()}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {commissionPct}% single-tier direct commission credited
                        automatically
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-14 border-t border-slate-200 bg-slate-50">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <h2 className="text-center text-2xl font-black text-slate-900">
            Frequently Asked Questions
          </h2>
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              {
                q: "Can I test BISE Paper Maker before paying?",
                a: `Yes! Signup is completely free and includes ${settings.freeTrialPapers} free AI exam papers so you can test the syllabus, Urdu formatting, and A4 PDF export first.`,
              },
              {
                q: "How do daily paper limits work?",
                a: `Individual Teacher gets ${settings.teacherBasicDailyLimit}/day (Rs. ${settings.accountPricePkr.toLocaleString()}), Teacher Premium gets ${settings.teacherProDailyLimit}/day (Rs. ${settings.teacherProPricePkr.toLocaleString()}), Academy gets ${settings.academyStandardDailyLimit}/day (Rs. ${settings.academyStandardPricePkr.toLocaleString()}), and Academy Pro gets ${settings.academyEnterpriseDailyLimit}/day (Rs. ${settings.academyEnterprisePricePkr.toLocaleString()}). Limits reset daily at midnight PKT.`,
              },
              {
                q: "What is included in Academy Own Test Paper Design?",
                a: "Academies & Schools (Rs. 7,500 & Rs. 15,000 plans) unlock custom branded paper layouts (Modern Boxed, Formal Double-Border, Classic BISE), centered school logo watermark, and custom header/footer branding.",
              },
              {
                q: "How do I pay and withdraw referral earnings?",
                a: "You can pay via JazzCash, EasyPaisa, or Bank Transfer and submit your Trx ID in My Portal. Referral earnings (30%) can be withdrawn anytime directly to your JazzCash, EasyPaisa, or Bank account.",
              },
            ].map((item) => (
              <div
                key={item.q}
                className="rounded-2xl border border-slate-200 bg-white p-5"
              >
                <h3 className="text-sm font-extrabold text-slate-900">
                  {item.q}
                </h3>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                  {item.a}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-slate-950 text-slate-400 py-8 border-t border-slate-800">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-4 text-xs">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-white font-bold">
              <GraduationCap className="h-4 w-4 text-emerald-400" />
              <span>BISE Paper Maker — Independent Educational SaaS</span>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              {settings.supportWhatsapp && (
                <span>WhatsApp Support: {settings.supportWhatsapp}</span>
              )}
              <Link href="/terms" className="hover:text-white">
                Terms of Service
              </Link>
              <Link href="/privacy" className="hover:text-white">
                Privacy Policy
              </Link>
              <Link href="/login" className="hover:text-white">
                Sign In
              </Link>
              <Link href="/signup" className="hover:text-white">
                Free Signup
              </Link>
            </div>
          </div>
          <p className="border-t border-slate-800 pt-3 text-[11px] text-slate-500 text-center sm:text-left">
            Disclaimer: BISE Paper Maker is independent AI educational software
            and is not affiliated with, endorsed by, or officially connected to
            BISE Lahore, any Punjab Board, or PECTAA/PCTB. All referral
            commissions are strictly single-tier direct sales commissions with
            no joining fee or multi-level structure.
          </p>
        </div>
      </footer>
    </div>
  );
}

