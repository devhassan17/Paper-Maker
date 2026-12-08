"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BookMarked,
  CheckCircle2,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  FileCheck2,
  Gift,
  GraduationCap,
  History,
  KeyRound,
  Loader2,
  LogOut,
  Minimize2,
  Printer,
  Save,
  Scissors,
  Shield,
  Sliders,
  Sparkles,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { DEFAULT_PAPER_CONFIG } from "@/data/curriculum";
import { SAMPLE_PAPER } from "@/data/samplePaper";
import { downloadExamPaperPdf } from "@/lib/pdfExport";
import { GeneratedPaper, PaperConfig } from "@/types/paper";
import { AppSettings, PublicUser } from "@/types/saas";
import { ApiKeyModal } from "./ApiKeyModal";
import { ConfigSidebar } from "./ConfigSidebar";
import { ExamPaperPreview } from "./ExamPaperPreview";
import MobileBottomNav from "./MobileBottomNav";

const STORAGE_KEY_API = "bise_paper_maker_gemini_key";
const STORAGE_KEY_SAVED = "bise_paper_maker_saved_papers";
const STORAGE_KEY_LOGO = "bise_paper_maker_watermark_logo";

export function PaperMakerApp() {
  const router = useRouter();
  const [authChecked, setAuthChecked] = useState(false);
  const [currentUser, setCurrentUser] = useState<PublicUser | null>(null);
  const [saasSettings, setSaasSettings] = useState<AppSettings | null>(null);
  const [upgradeRequiredMsg, setUpgradeRequiredMsg] = useState<string | null>(
    null
  );

  const [config, setConfig] = useState<PaperConfig>(DEFAULT_PAPER_CONFIG);
  const [paper, setPaper] = useState<GeneratedPaper>(SAMPLE_PAPER);
  const [isSample, setIsSample] = useState(true);

  const [apiKey, setApiKey] = useState("");
  const [serverKeyConfigured, setServerKeyConfigured] = useState(false);
  const [showApiModal, setShowApiModal] = useState(false);

  const [isGenerating, setIsGenerating] = useState(false);
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingKeyPdf, setIsExportingKeyPdf] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [showAnswerKey, setShowAnswerKey] = useState(false);
  const [showSourceTags, setShowSourceTags] = useState(false);
  const [compactMode, setCompactMode] = useState(true);
  const [twoPerPage, setTwoPerPage] = useState(false);
  const [mobileTab, setMobileTab] = useState<"builder" | "preview">("builder");

  const [savedPapers, setSavedPapers] = useState<GeneratedPaper[]>([]);
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);

  const paperRef = useRef<HTMLDivElement | null>(null);
  const answerKeyRef = useRef<HTMLDivElement | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 3500);
  };

  const refreshAuthUser = useCallback(async () => {
    try {
      const r = await fetch("/api/auth/me");
      const d = (await r.json()) as {
        authenticated?: boolean;
        user?: PublicUser | null;
        settings?: AppSettings;
      };
      if (d.authenticated && d.user) {
        setCurrentUser(d.user);
        if (d.settings) setSaasSettings(d.settings);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    let active = true;

    Promise.all([
      fetch("/api/auth/me").then((r) => r.json()),
      fetch("/api/health").then((r) => r.json()),
    ])
      .then(
        ([authData, healthData]: [
          {
            authenticated?: boolean;
            user?: PublicUser | null;
            settings?: AppSettings;
          },
          { serverKeyConfigured?: boolean },
        ]) => {
          if (!active) return;

          if (!authData.authenticated || !authData.user) {
            const params = new URLSearchParams(window.location.search);
            const ref = params.get("ref");
            if (ref) {
              router.replace(`/signup?ref=${encodeURIComponent(ref)}`);
            } else {
              router.replace("/login");
            }
            return;
          }

          setCurrentUser(authData.user);
          if (authData.settings) setSaasSettings(authData.settings);
          setAuthChecked(true);
          setServerKeyConfigured(Boolean(healthData.serverKeyConfigured));

          const today = new Date().toISOString().split("T")[0];
          const userSchool = authData.user.schoolName?.trim();
          setConfig((prev) => ({
            ...prev,
            date: prev.date || today,
            institutionName:
              userSchool && prev.institutionName === DEFAULT_PAPER_CONFIG.institutionName
                ? userSchool
                : prev.institutionName,
          }));
          setPaper((prev) => ({
            ...prev,
            config: {
              ...prev.config,
              date: prev.config.date || today,
            },
          }));

          try {
            const storedKey = localStorage.getItem(STORAGE_KEY_API) || "";
            if (storedKey) setApiKey(storedKey);

            const storedSaved = localStorage.getItem(STORAGE_KEY_SAVED);
            if (storedSaved) {
              const parsed = JSON.parse(storedSaved) as GeneratedPaper[];
              if (Array.isArray(parsed)) setSavedPapers(parsed);
            }

            const storedLogo = localStorage.getItem(STORAGE_KEY_LOGO) || "";
            if (storedLogo) {
              setConfig((prev) => ({ ...prev, watermarkLogo: storedLogo }));
              setPaper((prev) => ({
                ...prev,
                config: { ...prev.config, watermarkLogo: storedLogo },
              }));
            }
          } catch {
            // Ignore storage errors
          }
        }
      )
      .catch(() => {
        if (active) router.replace("/login");
      });

    return () => {
      active = false;
    };
  }, [router]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const isAdmin = currentUser?.role === "admin";

  const handleSaveApiKey = (newKey: string) => {
    setApiKey(newKey);
    try {
      if (newKey) {
        localStorage.setItem(STORAGE_KEY_API, newKey);
      } else {
        localStorage.removeItem(STORAGE_KEY_API);
      }
    } catch {
      // ignore
    }
    showToast(newKey ? "Gemini API key saved in browser." : "Saved key cleared.");
  };

  // Sync live cosmetic header/display updates to current paper preview
  const handleConfigChange = (next: PaperConfig) => {
    if (next.watermarkLogo !== config.watermarkLogo) {
      try {
        if (next.watermarkLogo) {
          localStorage.setItem(STORAGE_KEY_LOGO, next.watermarkLogo);
        } else {
          localStorage.removeItem(STORAGE_KEY_LOGO);
        }
      } catch {
        // Ignore storage quota errors
      }
    }
    setConfig(next);
    setPaper((prev) => ({
      ...prev,
      config: {
        ...prev.config,
        institutionName: next.institutionName,
        institutionSubtitle: next.institutionSubtitle,
        testTitle: next.testTitle,
        timeAllowed: next.timeAllowed,
        date: next.date,
        showStudentFields: next.showStudentFields,
        watermarkText: next.watermarkText,
        watermarkLogo: next.watermarkLogo,
        watermarkOpacity: next.watermarkOpacity,
        watermarkSize: next.watermarkSize,
        paperDesignStyle: next.paperDesignStyle,
        customFooterNote: next.customFooterNote,
        medium: next.medium,
        board: next.board,
        model: next.model,
        smartSyllabus: next.smartSyllabus,
        excludedTopics: next.excludedTopics,
        includeBookB: next.includeBookB,
        selectedBookBTopics: next.selectedBookBTopics,
        bookBItems: next.bookBItems,
      },
    }));
  };

  const handleGeneratePaper = async () => {
    setErrorMsg(null);
    setIsGenerating(true);

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (apiKey.trim()) {
        headers["x-gemini-api-key"] = apiKey.trim();
      }

      // Strip base64 logo from API payload to keep Vercel requests tiny & fast
      const configForApi: PaperConfig = { ...config, watermarkLogo: "" };

      const res = await fetch("/api/generate-paper", {
        method: "POST",
        headers,
        body: JSON.stringify({ config: configForApi }),
      });

      const data = (await res.json()) as {
        paper?: GeneratedPaper;
        error?: string;
        code?: string;
      };

      if (!res.ok || !data.paper) {
        const msg = data.error || "Failed to generate test paper.";
        if (
          res.status === 402 ||
          res.status === 429 ||
          data.code === "UPGRADE_REQUIRED" ||
          data.code === "DAILY_LIMIT_REACHED"
        ) {
          setUpgradeRequiredMsg(msg);
          setErrorMsg(null);
          return;
        }
        if (res.status === 401 && data.code === "AUTH_REQUIRED") {
          router.push("/login");
          return;
        }
        setErrorMsg(msg);
        if (
          isAdmin &&
          (res.status === 401 || msg.includes("MISSING_API_KEY"))
        ) {
          setShowApiModal(true);
        }
        return;
      }

      setUpgradeRequiredMsg(null);
      setPaper({
        ...data.paper,
        config: {
          ...data.paper.config,
          watermarkLogo: config.watermarkLogo,
          watermarkOpacity: config.watermarkOpacity,
          watermarkSize: config.watermarkSize,
        },
      });
      setIsSample(false);
      setShowAnswerKey(false);
      setMobileTab("preview");
      showToast(
        `Generated ${data.paper.config.subject} paper (${data.paper.totalMarks} marks)!`
      );
      void refreshAuthUser();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Network error while contacting Gemini API."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRegenerateQuestion = async (
    kind: "mcq" | "short" | "long" | "translation" | "bookB",
    id: string,
    sectionId?: string
  ) => {
    setErrorMsg(null);
    setRegeneratingId(id);

    try {
      const existingQuestions: string[] = [
        ...paper.mcqs.map((m) => m.textEn || m.textUr),
        ...paper.shortSections.flatMap((s) =>
          s.questions.map((q) => q.textEn || q.textUr)
        ),
        ...(paper.translationSection?.passages.map((p) => p.paragraphEn) ?? []),
        ...paper.longSection.questions.map((l) => l.partAEn || l.partAUr),
        ...(paper.bookBSections?.flatMap((b) =>
          b.items.map((it) => it.textEn || it.textUr)
        ) ?? []),
      ].filter(Boolean);

      const targetBookB =
        kind === "bookB"
          ? paper.bookBSections?.find((b) => b.id === id)
          : undefined;

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (apiKey.trim()) {
        headers["x-gemini-api-key"] = apiKey.trim();
      }

      const res = await fetch("/api/regenerate-question", {
        method: "POST",
        headers,
        body: JSON.stringify({
          kind,
          config: paper.config,
          existingQuestions,
          bookBItem: targetBookB
            ? {
              topic: targetBookB.topic,
              count: Math.max(1, targetBookB.items.length),
              marks: targetBookB.marks,
              selectedSubTopics: paper.config.bookBItems?.find(
                (b) => b.topic === targetBookB.topic
              )?.selectedSubTopics,
            }
            : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.question) {
        const msg = data.error || "Failed to regenerate question.";
        if (
          res.status === 402 ||
          res.status === 429 ||
          data.code === "UPGRADE_REQUIRED" ||
          data.code === "DAILY_LIMIT_REACHED"
        ) {
          setUpgradeRequiredMsg(msg);
          return;
        }
        if (res.status === 401 && data.code === "AUTH_REQUIRED") {
          router.push("/login");
          return;
        }
        setErrorMsg(msg);
        if (isAdmin && res.status === 401) {
          setShowApiModal(true);
        }
        return;
      }

      const q = data.question;
      if (kind === "mcq") {
        setPaper((prev) => ({
          ...prev,
          mcqs: prev.mcqs.map((m) =>
            m.id === id
              ? {
                ...m,
                textEn: q.textEn ?? "",
                textUr: q.textUr ?? "",
                optionsEn: [
                  q.optionsEn?.[0] ?? "",
                  q.optionsEn?.[1] ?? "",
                  q.optionsEn?.[2] ?? "",
                  q.optionsEn?.[3] ?? "",
                ],
                optionsUr: [
                  q.optionsUr?.[0] ?? "",
                  q.optionsUr?.[1] ?? "",
                  q.optionsUr?.[2] ?? "",
                  q.optionsUr?.[3] ?? "",
                ],
                correctIndex:
                  typeof q.correctIndex === "number" ? q.correctIndex : 0,
                chapter: q.chapter ?? m.chapter,
                source: q.source === "in-chapter" ? "in-chapter" : "exercise",
                explanationEn: q.explanationEn ?? "",
                explanationUr: q.explanationUr ?? "",
              }
              : m
          ),
        }));
      } else if (kind === "short" && sectionId) {
        setPaper((prev) => ({
          ...prev,
          shortSections: prev.shortSections.map((sec) =>
            sec.id === sectionId
              ? {
                ...sec,
                questions: sec.questions.map((sq) =>
                  sq.id === id
                    ? {
                      ...sq,
                      textEn: q.textEn ?? "",
                      textUr: q.textUr ?? "",
                      chapter: q.chapter ?? sq.chapter,
                      source:
                        q.source === "in-chapter"
                          ? "in-chapter"
                          : "exercise",
                      answerKeyEn: q.answerKeyEn ?? "",
                      answerKeyUr: q.answerKeyUr ?? "",
                    }
                    : sq
                ),
              }
              : sec
          ),
        }));
      } else if (kind === "translation") {
        setPaper((prev) =>
          prev.translationSection
            ? {
              ...prev,
              translationSection: {
                ...prev.translationSection,
                passages: prev.translationSection.passages.map((p) =>
                  p.id === id
                    ? {
                      ...p,
                      paragraphEn: q.paragraphEn ?? "",
                      urduTranslation: q.urduTranslation ?? "",
                      chapter: q.chapter ?? p.chapter,
                      source:
                        q.source === "exercise" ? "exercise" : "in-chapter",
                    }
                    : p
                ),
              },
            }
            : prev
        );
      } else if (kind === "bookB") {
        setPaper((prev) => ({
          ...prev,
          bookBSections: (prev.bookBSections ?? []).map((sec) =>
            sec.id === id
              ? {
                ...sec,
                topic: q.topic ?? sec.topic,
                instructionEn: q.instructionEn ?? sec.instructionEn,
                instructionUr: q.instructionUr ?? sec.instructionUr,
                passageText: q.passageText ?? "",
                items: Array.isArray(q.items)
                  ? q.items.map(
                    (
                      it: {
                        textEn?: string;
                        textUr?: string;
                        answerKeyEn?: string;
                        answerKeyUr?: string;
                      },
                      idx: number
                    ) => ({
                      id: `bookb-regen-${Date.now()}-${idx}`,
                      textEn: it.textEn ?? "",
                      textUr: it.textUr ?? "",
                      answerKeyEn: it.answerKeyEn ?? "",
                      answerKeyUr: it.answerKeyUr ?? "",
                    })
                  )
                  : sec.items,
              }
              : sec
          ),
        }));
      } else if (kind === "long") {
        setPaper((prev) => ({
          ...prev,
          longSection: {
            ...prev.longSection,
            questions: prev.longSection.questions.map((lq) =>
              lq.id === id
                ? {
                  ...lq,
                  partAEn: q.partAEn ?? "",
                  partAUr: q.partAUr ?? "",
                  partBEn: lq.hasSubParts ? (q.partBEn ?? "") : "",
                  partBUr: lq.hasSubParts ? (q.partBUr ?? "") : "",
                  chapter: q.chapter ?? lq.chapter,
                  source:
                    q.source === "in-chapter" ? "in-chapter" : "exercise",
                  answerKeyEn: q.answerKeyEn ?? "",
                  answerKeyUr: q.answerKeyUr ?? "",
                }
                : lq
            ),
          },
        }));
      }

      showToast("Question regenerated with Gemini AI!");
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to regenerate question."
      );
    } finally {
      setRegeneratingId(null);
    }
  };

  const getFilenameSlug = () =>
    `${paper.config.className}_${paper.config.subject}_${paper.totalMarks}Marks`
      .replace(/[^a-zA-Z0-9_-]+/g, "_")
      .replace(/_+/g, "_");

  const handleDownloadPdf = async () => {
    setIsExportingPdf(true);
    setErrorMsg(null);

    try {
      if (showAnswerKey) {
        setShowAnswerKey(false);
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        );
      }

      if (!paperRef.current) {
        setErrorMsg("Question Paper is not ready yet. Please try again.");
        return;
      }

      const slug = getFilenameSlug();

      // Always export ONLY the Question Paper (Answer Key downloads separately)
      await downloadExamPaperPdf({
        filename: twoPerPage ? `${slug}_2on1_A4.pdf` : `${slug}_Paper.pdf`,
        paperElement: paperRef.current,
        answerKeyElement: null,
        compact: compactMode,
        twoPerPage,
      });

      showToast(
        twoPerPage
          ? "2-on-1 A4 Paper PDF downloaded (cut along center line)!"
          : "Compact A4 Question Paper PDF downloaded!"
      );
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? `PDF export failed: ${err.message}. Try using the Print / Vector PDF button.`
          : "PDF export failed. Try Print / Vector PDF instead."
      );
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadAnswerKeyPdf = async () => {
    setIsExportingKeyPdf(true);
    setErrorMsg(null);

    try {
      if (!showAnswerKey) {
        setShowAnswerKey(true);
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        );
      }

      if (!answerKeyRef.current) {
        setErrorMsg("Answer Key is not ready yet. Please try again.");
        return;
      }

      const slug = getFilenameSlug();

      await downloadExamPaperPdf({
        filename: `${slug}_AnswerKey.pdf`,
        paperElement: answerKeyRef.current,
        answerKeyElement: null,
        compact: compactMode,
      });

      showToast("Answer Key PDF (A4) downloaded separately!");
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? `Answer Key PDF export failed: ${err.message}`
          : "Answer Key PDF export failed."
      );
    } finally {
      setIsExportingKeyPdf(false);
    }
  };

  const handleSaveToHistory = () => {
    const updated = [
      { ...paper, id: `saved-${Date.now()}`, createdAt: new Date().toISOString() },
      ...savedPapers.filter((p) => p.id !== paper.id),
    ].slice(0, 20);
    setSavedPapers(updated);
    try {
      localStorage.setItem(STORAGE_KEY_SAVED, JSON.stringify(updated));
    } catch {
      // ignore
    }
    showToast("Paper saved to History!");
  };

  const handleDeleteSaved = (id: string) => {
    const updated = savedPapers.filter((p) => p.id !== id);
    setSavedPapers(updated);
    try {
      localStorage.setItem(STORAGE_KEY_SAVED, JSON.stringify(updated));
    } catch {
      // ignore
    }
  };

  const keyReady = serverKeyConfigured || Boolean(apiKey.trim());

  if (!authChecked || !currentUser) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
          Loading BISE Paper Maker...
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell min-h-screen flex flex-col bg-slate-100">
      {saasSettings?.announcementBanner && (
        <div className="no-print bg-emerald-900 text-emerald-50 px-4 py-1.5 text-center text-xs font-semibold flex items-center justify-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-amber-300 shrink-0" />
          <span>{saasSettings.announcementBanner}</span>
        </div>
      )}

      {/* TOP NAVIGATION BAR */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs no-print">
        <div className="flex items-center justify-between gap-2 px-4 py-2.5">
          {/* Brand */}
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-sm">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-bold tracking-tight text-slate-900">
                  BISE Paper Maker
                </h1>
                <span className="hidden xl:inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                  {currentUser.planLabel}
                </span>
              </div>
              <p className="hidden md:block text-[11px] text-slate-500">
                {currentUser.fullName} •{" "}
                {isAdmin
                  ? "Main Admin (Unlimited)"
                  : currentUser.effectiveStatus === "active"
                    ? `Today: ${currentUser.dailyRemaining}/${currentUser.dailyLimit} left • ${currentUser.daysLeft}d active`
                    : currentUser.effectiveStatus === "trial"
                      ? `Free Trial: ${currentUser.trialRemaining}/${currentUser.trialLimit} papers left`
                      : "Plan Expired — Upgrade"}
              </p>
            </div>
          </Link>

          {/* Right Toolbar Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* AI Services Hub (desktop header; mobile uses bottom nav) */}
            {(saasSettings?.enabledServices?.aiHubEnabled || isAdmin) && (
              <Link
                href="/services"
                className="hidden lg:inline-flex items-center gap-1.5 rounded-xl border border-purple-200 bg-purple-50 px-2.5 py-1.5 text-xs font-bold text-purple-800 hover:bg-purple-100 transition"
                title="AI Services: Chatbot, Voice Call, Images, Voice Notes, Stickers & GIFs"
              >
                <Sparkles className="h-3.5 w-3.5 text-purple-700" />
                <span>AI Services</span>
              </Link>
            )}

            {/* Stored Papers & Answer Sheets Archive (desktop header; mobile uses bottom nav) */}
            <Link
              href="/papers"
              className="hidden lg:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
              title="All Generated Papers & Answer Sheets Archive"
            >
              <FileCheck2 className="h-3.5 w-3.5 text-emerald-700" />
              <span>Papers Archive</span>
            </Link>

            {/* Teacher Portal / Referrals Link (desktop header; mobile uses bottom nav) */}
            <Link
              href="/dashboard"
              className="hidden lg:inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition"
              title="Teacher Portal: Referral Code, Referees, Earnings & Billing"
            >
              <Gift className="h-3.5 w-3.5" />
              <span>My Portal</span>
            </Link>

            {/* Main Admin Link (desktop header; mobile uses bottom nav) */}
            {isAdmin && (
              <Link
                href="/admin"
                className="hidden lg:inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-indigo-700 transition"
                title="Main Admin Control Center"
              >
                <Shield className="h-3.5 w-3.5" />
                <span>Admin</span>
              </Link>
            )}

            {/* API Key Status Button (Admin-only) */}
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowApiModal(true)}
                className={
                  keyReady
                    ? "hidden sm:inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                    : "inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 animate-pulse"
                }
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">
                  {keyReady ? "Gemini Ready" : "Set API Key"}
                </span>
              </button>
            )}

            {/* History Button */}
            <button
              type="button"
              onClick={() => setShowHistoryDrawer(true)}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2 sm:px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
              title="Saved Papers History"
            >
              <History className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">Saved</span>
              {savedPapers.length > 0 && (
                <span className="rounded-full bg-slate-200 px-1.5 text-[10px] font-bold text-slate-700">
                  {savedPapers.length}
                </span>
              )}
            </button>

            {/* Save Current */}
            <button
              type="button"
              onClick={handleSaveToHistory}
              className="hidden md:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
              title="Save paper locally"
            >
              <Save className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">Save</span>
            </button>

            {/* Print / Vector PDF */}
            <button
              type="button"
              onClick={() => window.print()}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition"
              title="Open Print dialog (choose Save as PDF for crisp vector Urdu/English text)"
            >
              <Printer className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Print</span>
            </button>

            {/* Direct Download Question Paper PDF (A4) */}
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isExportingPdf}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-60 transition shadow-xs"
              title="Download Question Paper only as A4 PDF"
            >
              {isExportingPdf ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span>{isExportingPdf ? "Exporting..." : "PDF"}</span>
            </button>

            {/* Separate Answer Key PDF (A4) */}
            <button
              type="button"
              onClick={handleDownloadAnswerKeyPdf}
              disabled={isExportingKeyPdf}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-60 transition shadow-xs"
              title="Download Answer Key as a separate A4 PDF"
            >
              {isExportingKeyPdf ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">
                {isExportingKeyPdf ? "Exporting..." : "Key PDF"}
              </span>
              <span className="sm:hidden">Key</span>
            </button>

            {/* Logout */}
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition"
              title="Sign Out"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Mobile Tab Switcher */}
        <div className="flex lg:hidden border-t border-slate-200 bg-slate-50">
          <button
            type="button"
            onClick={() => setMobileTab("builder")}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold border-b-2 transition ${mobileTab === "builder"
              ? "border-emerald-600 text-emerald-700 bg-white"
              : "border-transparent text-slate-500"
              }`}
          >
            <Sliders className="h-3.5 w-3.5" /> Test Builder
          </button>
          <button
            type="button"
            onClick={() => setMobileTab("preview")}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold border-b-2 transition ${mobileTab === "preview"
              ? "border-emerald-600 text-emerald-700 bg-white"
              : "border-transparent text-slate-500"
              }`}
          >
            <FileCheck2 className="h-3.5 w-3.5" /> A4 Paper Preview (
            {paper.totalMarks} Marks)
          </button>
        </div>
      </header>

      {/* MAIN STUDIO SPLIT LAYOUT */}
      <div className="app-split flex-1 flex flex-col lg:flex-row lg:items-start">
        {/* LEFT SIDEBAR: TEST BUILDER */}
        <div
          className={`w-full lg:w-[400px] xl:w-[420px] shrink-0 lg:sticky lg:top-[57px] lg:h-[calc(100vh-57px)] pb-20 lg:pb-0 bg-white lg:border-r border-slate-200 no-print ${mobileTab === "builder" ? "block" : "hidden lg:block"
            }`}
        >
          <ConfigSidebar
            config={config}
            onChange={handleConfigChange}
            onGenerate={handleGeneratePaper}
            isGenerating={isGenerating}
            hasCustomDesign={currentUser.hasCustomDesign}
          />
        </div>

        {/* RIGHT CANVAS: LIVE A4 PAPER PREVIEW */}
        <main
          className={`flex-1 min-w-0 bg-slate-100 px-2.5 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24 lg:pb-16 print-only-container ${mobileTab === "preview" ? "block" : "hidden lg:block"
            }`}
        >
          {/* Upgrade / Daily Limit Banner */}
          {(upgradeRequiredMsg || !currentUser.canGenerate) && (
            <div className="no-print mx-auto max-w-[210mm] mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-gradient-to-r from-amber-50 to-emerald-50 px-4 py-3 text-xs text-slate-900 shadow-xs">
              <div className="flex items-start gap-2.5">
                <CreditCard className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
                <div>
                  <p className="font-bold text-slate-900">
                    {upgradeRequiredMsg ||
                      (currentUser.limitReason === "daily_limit_reached"
                        ? `Daily limit reached (${currentUser.papersToday}/${currentUser.dailyLimit} today on ${currentUser.planLabel}). Resets at midnight PKT or upgrade for higher daily limit!`
                        : `Upgrade Plan: Individual Rs. ${(saasSettings?.accountPricePkr ?? 1500).toLocaleString()} (3/day) • Teacher Pro Rs. ${(saasSettings?.teacherProPricePkr ?? 3500).toLocaleString()} (6/day) • Academy Rs. ${(saasSettings?.academyStandardPricePkr ?? 7500).toLocaleString()} (10/day)`)}
                  </p>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    Pay via JazzCash / EasyPaisa / Bank Transfer &amp; earn{" "}
                    {currentUser.directCommissionPercent ??
                      saasSettings?.referralCommissionPercent ??
                      30}
                    % direct referral commission on every teacher or academy you
                    personally invite!
                  </p>
                </div>
              </div>
              <Link
                href="/dashboard?tab=billing"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800 transition shrink-0"
              >
                View Plans &amp; Upgrade
              </Link>
            </div>
          )}

          {/* Toast & Error Alerts */}
          {errorMsg && (
            <div className="no-print mx-auto max-w-[210mm] mb-4 flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900 shadow-xs">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
                <div>
                  <p className="font-semibold">{errorMsg}</p>
                  {isAdmin && errorMsg.includes("API") && (
                    <button
                      type="button"
                      onClick={() => setShowApiModal(true)}
                      className="mt-1 inline-flex items-center gap-1 font-bold text-rose-700 underline"
                    >
                      Open Gemini API Settings
                    </button>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                className="text-rose-400 hover:text-rose-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {toastMsg && (
            <div className="no-print fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xl">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              {toastMsg}
            </div>
          )}

          {/* Paper Preview Control Ribbon */}
          <div className="no-print mx-auto max-w-[210mm] mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-2xs">
            <div className="flex items-center gap-2 text-xs">
              {isSample ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 font-semibold text-indigo-700">
                  <BookMarked className="h-3 w-3" /> Sample 9th Physics Preview
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3 w-3" /> Gemini AI Generated
                </span>
              )}
              <span className="hidden sm:inline text-slate-500">
                Hover any question to edit, regenerate, or delete
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAnswerKey(false)}
                  className={
                    !showAnswerKey
                      ? "rounded-md px-2.5 py-1 text-xs font-semibold transition bg-slate-900 text-white shadow-2xs"
                      : "rounded-md px-2.5 py-1 text-xs font-semibold transition text-slate-600 hover:text-slate-900"
                  }
                >
                  Question Paper
                </button>
                <button
                  type="button"
                  onClick={() => setShowAnswerKey(true)}
                  className={
                    showAnswerKey
                      ? "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition bg-emerald-700 text-white shadow-2xs"
                      : "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition text-slate-600 hover:text-slate-900"
                  }
                >
                  {showAnswerKey ? (
                    <Eye className="h-3 w-3" />
                  ) : (
                    <EyeOff className="h-3 w-3" />
                  )}
                  Answer Key
                </button>
              </div>

              {!showAnswerKey && (
                <>
                  <button
                    type="button"
                    onClick={() => setCompactMode((c) => !c)}
                    title="Minimize spacing & margins to fit maximum questions per A4 page (saves printing cost)"
                    className={
                      compactMode
                        ? "inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 transition"
                        : "inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 transition"
                    }
                  >
                    <Minimize2 className="h-3 w-3" />
                    {compactMode ? "Paper Saver: ON" : "Spacious"}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const next = !twoPerPage;
                      setTwoPerPage(next);
                      if (next) setCompactMode(true);
                    }}
                    title="Put 2 copies of this test on 1 A4 sheet with a center cut line (50% less paper for chapter tests)"
                    className={
                      twoPerPage
                        ? "inline-flex items-center gap-1 rounded-lg border border-indigo-300 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-800 transition"
                        : "inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 transition"
                    }
                  >
                    <Scissors className="h-3 w-3" />
                    {twoPerPage ? "2 Copies / A4: ON" : "2 Copies / A4"}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowSourceTags((s) => !s)}
                    className={
                      showSourceTags
                        ? "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition border-emerald-300 bg-emerald-50 text-emerald-800"
                        : "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                    }
                  >
                    <Tag className="h-3 w-3" />
                    {showSourceTags ? "Tags: ON" : "Tags"}
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Loading Overlay while Generating */}
          {isGenerating ? (
            <div className="no-print mx-auto max-w-[210mm] min-h-[600px] rounded-2xl border border-slate-200 bg-white p-10 flex flex-col items-center justify-center text-center shadow-lg">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 mb-4">
                <Loader2 className="h-8 w-8 animate-spin" />
              </div>
              <h2 className="text-lg font-bold text-slate-900">
                Crafting Your {config.board} Exam Paper...
              </h2>
              <p className="mt-1.5 max-w-md text-xs sm:text-sm text-slate-500">
                Gemini AI is selecting authentic{" "}
                {config.questionSource === "exercise"
                  ? "textbook exercise"
                  : config.questionSource === "in-chapter"
                    ? "in-chapter conceptual"
                    : "exercise & in-chapter"}{" "}
                questions for{" "}
                <strong className="text-slate-700">
                  {config.className} {config.subject}
                </strong>{" "}
                in{" "}
                <strong className="text-slate-700">{config.medium}</strong>{" "}
                medium.
              </p>
              <div className="mt-5 flex items-center gap-2 text-xs text-emerald-700 font-medium">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
                Usually takes 6–15 seconds
              </div>
            </div>
          ) : (
            <ExamPaperPreview
              paper={paper}
              onUpdatePaper={setPaper}
              onRegenerateQuestion={handleRegenerateQuestion}
              regeneratingId={regeneratingId}
              showSourceTags={showSourceTags}
              showAnswerKey={showAnswerKey}
              compactMode={compactMode}
              paperRef={paperRef}
              answerKeyRef={answerKeyRef}
            />
          )}
        </main>
      </div >

      {/* API KEY & MODEL MODAL (Admin-only) */}
      {isAdmin && showApiModal && (
        <ApiKeyModal
          isOpen={showApiModal}
          onClose={() => setShowApiModal(false)}
          apiKey={apiKey}
          onSaveApiKey={handleSaveApiKey}
          model={config.model}
          onChangeModel={(model) => handleConfigChange({ ...config, model })}
          serverKeyConfigured={serverKeyConfigured}
        />
      )}

      {/* SAVED PAPERS HISTORY DRAWER */}
      {
        showHistoryDrawer && (
          <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs no-print">
            <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <div className="flex items-center gap-2">
                  <History className="h-4.5 w-4.5 text-emerald-600" />
                  <h2 className="text-sm font-bold text-slate-900">
                    Saved Test Papers ({savedPapers.length})
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowHistoryDrawer(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                {savedPapers.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-500">
                    <p className="font-semibold text-slate-700 mb-1">
                      No saved papers yet
                    </p>
                    Click the Save button in the top bar to keep any generated
                    test paper for quick re-printing later.
                  </div>
                ) : (
                  savedPapers.map((sp) => (
                    <div
                      key={sp.id}
                      className="rounded-xl border border-slate-200 p-3 hover:border-emerald-400 transition bg-slate-50/50"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setPaper(sp);
                            setConfig(sp.config);
                            setIsSample(false);
                            setShowHistoryDrawer(false);
                            setMobileTab("preview");
                            showToast("Loaded saved paper!");
                          }}
                          className="text-left flex-1"
                        >
                          <p className="text-xs font-bold text-slate-900">
                            {sp.config.className} — {sp.config.subject}
                          </p>
                          <p className="text-[11px] text-slate-600 mt-0.5">
                            {sp.config.board} • {sp.totalMarks} Marks •{" "}
                            {sp.config.medium}
                          </p>
                          <p className="text-[10px] text-slate-400 mt-1">
                            Saved {new Date(sp.createdAt).toLocaleString()}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSaved(sp.id)}
                          className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Delete saved paper"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )
      }
      <MobileBottomNav
        isAdmin={isAdmin}
        showAiServices={Boolean(saasSettings?.enabledServices?.aiHubEnabled)}
      />
    </div >
  );
}

