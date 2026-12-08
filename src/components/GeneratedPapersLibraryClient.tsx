"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Calendar,
  CheckCircle2,
  Download,
  Eye,
  FileCheck2,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Loader2,
  LogOut,
  Printer,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { downloadExamPaperPdf } from "@/lib/pdfExport";
import {
  GeneratedPaperLogFull,
  GeneratedPaperLogSummary,
  PublicUser,
} from "@/types/saas";
import { ExamPaperPreview } from "./ExamPaperPreview";
import MobileBottomNav from "./MobileBottomNav";

interface PapersApiResponse {
  user: PublicUser;
  papers: GeneratedPaperLogSummary[];
  error?: string;
}

export function GeneratedPapersLibraryClient() {
  const router = useRouter();
  const [user, setUser] = useState<PublicUser | null>(null);
  const [papers, setPapers] = useState<GeneratedPaperLogSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("all");
  const [scopeFilter, setScopeFilter] = useState("all");
  const [alpFilter, setAlpFilter] = useState<"all" | "true" | "false">("all");
  const [adminScope, setAdminScope] = useState<"all" | "mine">("all");

  // Full Paper & Answer Sheet Viewer
  const [activePaper, setActivePaper] = useState<GeneratedPaperLogFull | null>(
    null
  );
  const [viewerTab, setViewerTab] = useState<"paper" | "answer">("paper");
  const [loadingPaperId, setLoadingPaperId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);

  const paperRef = useRef<HTMLDivElement | null>(null);
  const answerKeyRef = useRef<HTMLDivElement | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((c) => (c === msg ? null : c)), 3200);
  };

  const fetchPapers = useCallback(
    async (mineOnly = false) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(mineOnly ? "/api/papers?mine=1" : "/api/papers");
        if (res.status === 401) {
          router.replace("/login");
          return;
        }
        const json = (await res.json()) as PapersApiResponse;
        if (!res.ok) {
          setError(json.error || "Failed to load generated papers.");
          return;
        }
        setUser(json.user);
        setPapers(json.papers || []);
      } catch {
        setError("Network error while loading generated papers.");
      } finally {
        setLoading(false);
      }
    },
    [router]
  );

  useEffect(() => {
    let active = true;
    fetch("/api/papers")
      .then(async (res) => {
        if (!active) return;
        if (res.status === 401) {
          router.replace("/login");
          return;
        }
        const json = (await res.json()) as PapersApiResponse;
        if (!active) return;
        if (!res.ok) {
          setError(json.error || "Failed to load generated papers.");
        } else {
          setUser(json.user);
          setPapers(json.papers || []);
        }
      })
      .catch(() => {
        if (active) setError("Network error while loading generated papers.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  const handleOpenPaper = async (
    id: string,
    openTab: "paper" | "answer"
  ) => {
    setLoadingPaperId(id);
    setError(null);
    try {
      const res = await fetch(`/api/papers?id=${encodeURIComponent(id)}`);
      const json = (await res.json()) as {
        paper?: GeneratedPaperLogFull;
        error?: string;
      };
      if (!res.ok || !json.paper) {
        setError(json.error || "Could not load paper.");
        return;
      }
      setActivePaper(json.paper);
      setViewerTab(openTab);
    } catch {
      setError("Network error loading paper.");
    } finally {
      setLoadingPaperId(null);
    }
  };

  const handleDeletePaper = async (item: GeneratedPaperLogSummary) => {
    if (
      !window.confirm(
        `Delete saved paper "${item.className} — ${item.subject}" (${new Date(item.createdAt).toLocaleDateString()})?`
      )
    ) {
      return;
    }
    setDeletingId(item.id);
    setError(null);
    try {
      const res = await fetch(
        `/api/papers?id=${encodeURIComponent(item.id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const j = (await res.json()) as { error?: string };
        setError(j.error || "Failed to delete paper.");
        return;
      }
      setPapers((prev) => prev.filter((p) => p.id !== item.id));
      if (activePaper?.id === item.id) setActivePaper(null);
      showToast("Paper deleted from library.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleDownloadActivePdf = async (kind: "paper" | "answer") => {
    if (!activePaper) return;
    setExportingPdf(true);
    try {
      const needsSwitch =
        (kind === "paper" && viewerTab !== "paper") ||
        (kind === "answer" && viewerTab !== "answer");
      if (needsSwitch) {
        setViewerTab(kind);
        await new Promise((r) => setTimeout(r, 250));
      }
      const el = kind === "paper" ? paperRef.current : answerKeyRef.current;
      if (!el) {
        setError("Preview sheet not ready yet. Please try again.");
        return;
      }
      const slug = `${activePaper.className}_${activePaper.subject}`
        .replace(/[^a-zA-Z0-9]+/g, "_")
        .replace(/^_|_$/g, "");
      await downloadExamPaperPdf({
        filename:
          kind === "paper" ? `${slug}_Paper.pdf` : `${slug}_AnswerSheet.pdf`,
        paperElement: el,
        answerKeyElement: null,
        compact: true,
      });
      showToast(
        kind === "paper"
          ? "Question Paper PDF downloaded!"
          : "Answer Sheet PDF downloaded!"
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Failed to export PDF."
      );
    } finally {
      setExportingPdf(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const distinctClasses = useMemo(() => {
    const set = new Set<string>();
    papers.forEach((p) => {
      if (p.className) set.add(p.className);
    });
    return Array.from(set);
  }, [papers]);

  const filteredPapers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return papers.filter((p) => {
      if (classFilter !== "all" && p.className !== classFilter) return false;
      if (scopeFilter !== "all" && p.syllabusScope !== scopeFilter) return false;
      if (alpFilter === "true" && !p.smartSyllabus) return false;
      if (alpFilter === "false" && p.smartSyllabus) return false;
      if (!q) return true;
      return (
        p.subject.toLowerCase().includes(q) ||
        p.className.toLowerCase().includes(q) ||
        p.board.toLowerCase().includes(q) ||
        p.username.toLowerCase().includes(q) ||
        p.fullName.toLowerCase().includes(q) ||
        p.schoolName.toLowerCase().includes(q) ||
        p.institutionName.toLowerCase().includes(q) ||
        p.syllabusScope.toLowerCase().includes(q) ||
        p.selectedChapters.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [papers, classFilter, scopeFilter, alpFilter, search]);

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
          Loading Generated Papers Archive...
        </div>
      </div>
    );
  }

  const isAdmin = user.role === "admin";
  const alpTrueCount = papers.filter((p) => p.smartSyllabus).length;
  const fullBookCount = papers.filter(
    (p) => p.syllabusScope === "Full Book"
  ).length;
  const halfBookCount = papers.filter(
    (p) => p.syllabusScope === "Half Book"
  ).length;

  return (
    <div className="min-h-screen bg-slate-100">
      {/* HEADER */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs no-print">
        <div className="mx-auto max-w-7xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-xs"
            >
              <GraduationCap className="h-5 w-5" />
            </Link>
            <div>
              <h1 className="text-sm sm:text-base font-extrabold text-slate-900">
                {isAdmin
                  ? "All Generated Papers & Answer Sheets"
                  : "My Generated Papers & Answer Sheets"}
              </h1>
              <p className="text-[11px] text-slate-500">
                {user.fullName} (@{user.username}) • Stored permanently with
                Answer Sheets, Class, Subject, Chapters &amp; ALP info
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fetchPapers(adminScope === "mine")}
              className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
              title="Refresh archive"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
            <Link
              href="/studio"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Paper Studio</span>
            </Link>
            <Link
              href="/dashboard"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
            >
              <LayoutDashboard className="h-3.5 w-3.5 text-emerald-700" />
              <span>My Portal</span>
            </Link>
            {isAdmin && (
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
              className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-700 transition"
              title="Logout"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-3 sm:px-4 py-4 sm:py-6 pb-24 lg:pb-8 space-y-5 no-print">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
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

        {/* SUMMARY KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="text-[11px] font-bold uppercase text-slate-400">
              Stored Papers
            </div>
            <div className="mt-1 text-2xl font-black text-slate-900">
              {papers.length}
            </div>
            <div className="mt-0.5 text-[11px] text-emerald-700 font-semibold">
              All include Answer Sheets
            </div>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 shadow-2xs">
            <div className="text-[11px] font-bold uppercase text-emerald-700">
              ALP Smart Syllabus (True)
            </div>
            <div className="mt-1 text-2xl font-black text-emerald-950">
              {alpTrueCount}
            </div>
            <div className="mt-0.5 text-[11px] text-emerald-800">
              ALP False: {papers.length - alpTrueCount}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="text-[11px] font-bold uppercase text-slate-400">
              Full Book / Half Book
            </div>
            <div className="mt-1 text-2xl font-black text-slate-900">
              {fullBookCount} / {halfBookCount}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              Chapter-wise:{" "}
              {papers.length - fullBookCount - halfBookCount}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs flex flex-col justify-between">
            <div className="text-[11px] font-bold uppercase text-slate-400">
              Quick Action
            </div>
            <Link
              href="/studio"
              className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800 transition"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Generate New Paper
            </Link>
          </div>
        </div>

        {/* FILTER TOOLBAR */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <div className="inline-flex rounded-xl bg-slate-100 p-0.5 border border-slate-200 mr-1">
                <button
                  type="button"
                  onClick={() => {
                    setAdminScope("all");
                    fetchPapers(false);
                  }}
                  className={
                    adminScope === "all"
                      ? "rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white"
                      : "rounded-lg px-2.5 py-1 text-[11px] font-semibold text-slate-600"
                  }
                >
                  All Teachers
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAdminScope("mine");
                    fetchPapers(true);
                  }}
                  className={
                    adminScope === "mine"
                      ? "rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white"
                      : "rounded-lg px-2.5 py-1 text-[11px] font-semibold text-slate-600"
                  }
                >
                  My Papers
                </button>
              </div>
            )}

            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
            >
              <option value="all">All Classes</option>
              {distinctClasses.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={scopeFilter}
              onChange={(e) => setScopeFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
            >
              <option value="all">All Scopes</option>
              <option value="Chapter-wise">Chapter-wise</option>
              <option value="Half Book">Half Book</option>
              <option value="Full Book">Full Book</option>
            </select>

            <select
              value={alpFilter}
              onChange={(e) =>
                setAlpFilter(e.target.value as "all" | "true" | "false")
              }
              className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
            >
              <option value="all">ALP: All</option>
              <option value="true">ALP: True (Smart Syllabus)</option>
              <option value="false">ALP: False (Full Syllabus)</option>
            </select>
          </div>

          <div className="relative w-full sm:w-auto">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                isAdmin
                  ? "Search teacher, subject, class, chapter..."
                  : "Search subject, class, chapter..."
              }
              className="w-full sm:w-72 rounded-xl border border-slate-300 bg-white pl-8 pr-3 py-2 text-xs text-slate-900"
            />
          </div>
        </div>

        {/* PAPERS TABLE */}
        <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-x-auto">
          {filteredPapers.length === 0 ? (
            <div className="p-12 text-center">
              <BookOpen className="h-9 w-9 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-700">
                No generated papers found
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Every exam paper you generate in Paper Studio is automatically
                saved here with its Answer Sheet, Chapters, Scope, and ALP
                status.
              </p>
              <Link
                href="/studio"
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
              >
                <Sparkles className="h-3.5 w-3.5" /> Create Your First Paper
              </Link>
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-3">Date &amp; Time</th>
                  {isAdmin && <th className="px-4 py-3">Teacher</th>}
                  <th className="px-4 py-3">Class &amp; Subject</th>
                  <th className="px-4 py-3">Scope &amp; Chapters</th>
                  <th className="px-4 py-3">ALP Status</th>
                  <th className="px-4 py-3">Marks / Sheet</th>
                  <th className="px-4 py-3 text-right">Paper &amp; Answer Sheet</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPapers.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 whitespace-nowrap text-[11px] text-slate-600">
                      <div className="inline-flex items-center gap-1 font-semibold text-slate-800">
                        <Calendar className="h-3 w-3 text-slate-400" />
                        {new Date(p.createdAt).toLocaleDateString()}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {new Date(p.createdAt).toLocaleTimeString()}
                      </div>
                    </td>

                    {isAdmin && (
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">
                          {p.fullName || p.username}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          @{p.username}
                          {p.schoolName ? ` • ${p.schoolName}` : ""}
                        </div>
                      </td>
                    )}

                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">
                        {p.className} — {p.subject}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {p.board} • <span className="capitalize">{p.medium}</span>
                        {p.includeBookB && (
                          <span className="ml-1.5 rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-800">
                            +Book B
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3 max-w-xs">
                      <span
                        className={
                          p.syllabusScope === "Full Book"
                            ? "inline-flex rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-extrabold text-indigo-800"
                            : p.syllabusScope === "Half Book"
                              ? "inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-800"
                              : "inline-flex rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-extrabold text-slate-700"
                        }
                      >
                        {p.syllabusScope} ({p.selectedChapters.length} ch)
                      </span>
                      <div
                        className="mt-1 text-[11px] text-slate-500 truncate"
                        title={p.selectedChapters.join(", ")}
                      >
                        {p.selectedChapters.length > 0
                          ? p.selectedChapters.slice(0, 3).join(", ") +
                          (p.selectedChapters.length > 3
                            ? ` +${p.selectedChapters.length - 3} more`
                            : "")
                          : "Full Syllabus"}
                      </div>
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      {p.smartSyllabus ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-800">
                          <CheckCircle2 className="h-3 w-3" />
                          ALP: True
                        </span>
                      ) : (
                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                          ALP: False
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-extrabold text-slate-900">
                        {p.totalMarks} Marks
                      </div>
                      <div className="text-[10px] font-semibold text-emerald-700">
                        Answer Sheet Ready
                      </div>
                    </td>

                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={loadingPaperId === p.id}
                          onClick={() => handleOpenPaper(p.id, "paper")}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                        >
                          {loadingPaperId === p.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <FileText className="h-3 w-3" />
                          )}
                          Paper
                        </button>
                        <button
                          type="button"
                          disabled={loadingPaperId === p.id}
                          onClick={() => handleOpenPaper(p.id, "answer")}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                        >
                          <FileCheck2 className="h-3 w-3" />
                          Answer Sheet
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === p.id}
                          onClick={() => handleDeletePaper(p)}
                          title="Delete saved paper"
                          className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </main>

      {/* FULL PAPER & ANSWER SHEET VIEWER MODAL */}
      {activePaper && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex flex-col overflow-hidden">
          {/* Viewer Top Control Bar */}
          <div className="no-print shrink-0 bg-slate-900 text-white px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-sm font-extrabold">
                <span>
                  {activePaper.className} — {activePaper.subject}
                </span>
                <span className="rounded-full bg-indigo-500/30 border border-indigo-400/40 px-2 py-0.5 text-[10px]">
                  {activePaper.syllabusScope}
                </span>
                <span
                  className={
                    activePaper.smartSyllabus
                      ? "rounded-full bg-emerald-500/30 border border-emerald-400/40 px-2 py-0.5 text-[10px] text-emerald-200"
                      : "rounded-full bg-slate-700 px-2 py-0.5 text-[10px] text-slate-200"
                  }
                >
                  ALP: {activePaper.smartSyllabus ? "True" : "False"}
                </span>
              </div>
              <div className="text-[11px] text-slate-400">
                {new Date(activePaper.createdAt).toLocaleString()} •{" "}
                {activePaper.totalMarks} Marks • {activePaper.board}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl bg-slate-800 p-0.5 border border-slate-700">
                <button
                  type="button"
                  onClick={() => setViewerTab("paper")}
                  className={
                    viewerTab === "paper"
                      ? "inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-slate-900"
                      : "inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white"
                  }
                >
                  <Eye className="h-3.5 w-3.5" /> Question Paper
                </button>
                <button
                  type="button"
                  onClick={() => setViewerTab("answer")}
                  className={
                    viewerTab === "answer"
                      ? "inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950"
                      : "inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white"
                  }
                >
                  <FileCheck2 className="h-3.5 w-3.5" /> Answer Sheet
                </button>
              </div>

              <button
                type="button"
                disabled={exportingPdf}
                onClick={() => handleDownloadActivePdf("paper")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 border border-slate-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-700 disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" /> Paper PDF
              </button>
              <button
                type="button"
                disabled={exportingPdf}
                onClick={() => handleDownloadActivePdf("answer")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" /> Answer PDF
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-slate-800 border border-slate-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-700"
              >
                <Printer className="h-3.5 w-3.5" /> Print
              </button>
              <button
                type="button"
                onClick={() => setActivePaper(null)}
                className="rounded-xl bg-rose-600 p-1.5 text-white hover:bg-rose-500"
                title="Close viewer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Live Exam Paper / Answer Sheet Render */}
          <div className="flex-1 overflow-y-auto bg-slate-200 p-4 sm:p-8 print-only-container">
            <ExamPaperPreview
              paper={activePaper.paperSnapshot}
              onUpdatePaper={(next) =>
                setActivePaper((prev) =>
                  prev ? { ...prev, paperSnapshot: next } : prev
                )
              }
              onRegenerateQuestion={async () => { }}
              regeneratingId={null}
              showSourceTags={false}
              showAnswerKey={viewerTab === "answer"}
              compactMode={true}
              paperRef={paperRef}
              answerKeyRef={answerKeyRef}
            />
          </div>
        </div>
      )}
      <MobileBottomNav isAdmin={isAdmin} showAiServices />
    </div>
  );
}
