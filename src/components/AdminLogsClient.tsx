"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Eye,
  FileText,
  Globe,
  Loader2,
  LogIn,
  LogOut,
  Monitor,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  ActivityLog,
  GeneratedPaperLogFull,
  GeneratedPaperLogSummary,
  LoginLogRecord,
  PublicUser,
} from "@/types/saas";

type LogsTab = "papers" | "logins" | "activity";

interface AdminLogsResponse {
  admin: PublicUser;
  summary: {
    totalLogins: number;
    loginsToday: number;
    failedLogins: number;
    totalPapersLogged: number;
    papersToday: number;
    topSubject: string;
    totalActivityEvents: number;
  };
  loginLogs: LoginLogRecord[];
  paperLogs: GeneratedPaperLogSummary[];
  activityLogs: ActivityLog[];
}

export function AdminLogsClient() {
  const router = useRouter();
  const [tab, setTab] = useState<LogsTab>("papers");
  const [data, setData] = useState<AdminLogsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [loginStatusFilter, setLoginStatusFilter] = useState<
    "all" | "success" | "failed"
  >("all");
  const [paperMediumFilter, setPaperMediumFilter] = useState<string>("all");
  const [activityCategory, setActivityCategory] = useState<
    "all" | "auth" | "paper" | "payment" | "admin"
  >("all");

  // Full Paper Viewer Modal
  const [viewingPaper, setViewingPaper] =
    useState<GeneratedPaperLogFull | null>(null);
  const [loadingPaperId, setLoadingPaperId] = useState<string | null>(null);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/logs");
      if (res.status === 401 || res.status === 403) {
        router.replace("/login");
        return;
      }
      const json = (await res.json()) as AdminLogsResponse & {
        error?: string;
      };
      if (!res.ok) {
        setError(json.error || "Failed to load logs.");
        return;
      }
      setData(json);
    } catch {
      setError("Network error while loading Main Admin Logs.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/logs")
      .then(async (res) => {
        if (!active) return;
        if (res.status === 401 || res.status === 403) {
          router.replace("/login");
          return;
        }
        const json = (await res.json()) as AdminLogsResponse & {
          error?: string;
        };
        if (!active) return;
        if (!res.ok) {
          setError(json.error || "Failed to load logs.");
        } else {
          setData(json);
        }
      })
      .catch(() => {
        if (active) setError("Network error while loading Main Admin Logs.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  const handleOpenPaper = async (paperLogId: string) => {
    setLoadingPaperId(paperLogId);
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/logs?paperLogId=${encodeURIComponent(paperLogId)}`
      );
      const json = (await res.json()) as {
        paperLog?: GeneratedPaperLogFull;
        error?: string;
      };
      if (!res.ok || !json.paperLog) {
        setError(json.error || "Could not load paper snapshot.");
        return;
      }
      setViewingPaper(json.paperLog);
    } catch {
      setError("Network error loading paper preview.");
    } finally {
      setLoadingPaperId(null);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const q = search.trim().toLowerCase();

  const filteredPaperLogs = useMemo(() => {
    if (!data) return [];
    return data.paperLogs.filter((p) => {
      if (paperMediumFilter !== "all" && p.medium !== paperMediumFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.username.toLowerCase().includes(q) ||
        p.fullName.toLowerCase().includes(q) ||
        p.schoolName.toLowerCase().includes(q) ||
        p.subject.toLowerCase().includes(q) ||
        p.className.toLowerCase().includes(q) ||
        p.board.toLowerCase().includes(q) ||
        p.institutionName.toLowerCase().includes(q) ||
        p.selectedChapters.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [data, paperMediumFilter, q]);

  const filteredLoginLogs = useMemo(() => {
    if (!data) return [];
    return data.loginLogs.filter((l) => {
      if (loginStatusFilter !== "all" && l.status !== loginStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        l.username.toLowerCase().includes(q) ||
        l.fullName.toLowerCase().includes(q) ||
        l.schoolName.toLowerCase().includes(q) ||
        l.ipAddress.toLowerCase().includes(q) ||
        l.userAgent.toLowerCase().includes(q) ||
        l.reason.toLowerCase().includes(q)
      );
    });
  }, [data, loginStatusFilter, q]);

  const filteredActivityLogs = useMemo(() => {
    if (!data) return [];
    return data.activityLogs.filter((a) => {
      if (activityCategory !== "all") {
        const act = a.action.toUpperCase();
        if (
          activityCategory === "auth" &&
          !/LOGIN|SIGNUP/.test(act)
        ) {
          return false;
        }
        if (
          activityCategory === "paper" &&
          !/PAPER|QUESTION/.test(act)
        ) {
          return false;
        }
        if (
          activityCategory === "payment" &&
          !/PAYMENT|PAYOUT/.test(act)
        ) {
          return false;
        }
        if (
          activityCategory === "admin" &&
          !/ADMIN|SETTINGS|SYSTEM/.test(act)
        ) {
          return false;
        }
      }
      if (!q) return true;
      return (
        a.actorUsername.toLowerCase().includes(q) ||
        a.action.toLowerCase().includes(q) ||
        a.details.toLowerCase().includes(q) ||
        (a.ipAddress || "").toLowerCase().includes(q)
      );
    });
  }, [data, activityCategory, q]);

  if (loading || !data) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-white">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-400" />
          Loading Complete Activity &amp; Paper Logs...
        </div>
      </div>
    );
  }

  const { summary, admin } = data;

  return (
    <div className="min-h-screen bg-slate-100">
      {/* HEADER */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950 text-white">
        <div className="mx-auto max-w-7xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-indigo-600 text-white shadow-sm">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-extrabold tracking-tight">
                Complete Admin Logs &amp; Paper Tracker
              </h1>
              <p className="text-[11px] text-slate-400">
                Who logged in • Who generated papers • Inspect every generated
                exam paper (@{admin.username})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchLogs}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition"
              title="Refresh logs"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-500 transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Main Admin</span>
            </Link>
            <Link
              href="/studio"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 transition"
            >
              <span>Paper Studio</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:text-rose-300 transition"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 space-y-6">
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

        {/* SUMMARY KPI CARDS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 shadow-2xs">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase text-emerald-700">
              <span>Generated Papers</span>
              <FileText className="h-4 w-4" />
            </div>
            <div className="mt-1 text-3xl font-black text-emerald-950">
              {summary.totalPapersLogged}
            </div>
            <div className="mt-1 text-xs font-semibold text-emerald-800">
              {summary.papersToday} generated today
            </div>
          </div>

          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 shadow-2xs">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase text-indigo-700">
              <span>Login Events</span>
              <LogIn className="h-4 w-4" />
            </div>
            <div className="mt-1 text-3xl font-black text-indigo-950">
              {summary.totalLogins}
            </div>
            <div className="mt-1 text-xs text-indigo-800">
              <strong>{summary.loginsToday}</strong> today •{" "}
              <span
                className={
                  summary.failedLogins > 0
                    ? "font-bold text-rose-600"
                    : "text-slate-600"
                }
              >
                {summary.failedLogins} failed
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase text-slate-400">
              <span>Top Generated Subject</span>
              <BookOpen className="h-4 w-4 text-slate-400" />
            </div>
            <div className="mt-2 text-base font-extrabold text-slate-900 truncate">
              {summary.topSubject}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              Most requested by teachers
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase text-slate-400">
              <span>Total Audit Events</span>
              <ShieldCheck className="h-4 w-4 text-slate-400" />
            </div>
            <div className="mt-1 text-3xl font-black text-slate-900">
              {summary.totalActivityEvents}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              Auth, Papers, Payments &amp; Admin
            </div>
          </div>
        </div>

        {/* TABS + SEARCH BAR */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTab("papers")}
              className={
                tab === "papers"
                  ? "inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white shadow-xs"
                  : "inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              }
            >
              <FileText className="h-3.5 w-3.5" />
              Generated Papers ({data.paperLogs.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("logins")}
              className={
                tab === "logins"
                  ? "inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white shadow-xs"
                  : "inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              }
            >
              <LogIn className="h-3.5 w-3.5" />
              Who Logged In ({data.loginLogs.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("activity")}
              className={
                tab === "activity"
                  ? "inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white shadow-xs"
                  : "inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              }
            >
              <Activity className="h-3.5 w-3.5" />
              All Activity ({data.activityLogs.length})
            </button>
          </div>

          <div className="relative w-full sm:w-auto">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search user, subject, class, IP, chapter..."
              className="w-full sm:w-80 rounded-xl border border-slate-300 bg-white pl-8 pr-3 py-2 text-xs text-slate-900"
            />
          </div>
        </div>

        {/* ==================== TAB 1: GENERATED PAPERS ==================== */}
        {tab === "papers" && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold text-slate-500">
                Medium:
              </span>
              {["all", "english", "urdu", "bilingual"].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPaperMediumFilter(m)}
                  className={
                    paperMediumFilter === m
                      ? "rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white capitalize"
                      : "rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 capitalize"
                  }
                >
                  {m}
                </button>
              ))}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-x-auto">
              {filteredPaperLogs.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500">
                  No generated papers recorded yet matching your filter.
                </div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                    <tr>
                      <th className="px-4 py-3">Date &amp; Time</th>
                      <th className="px-4 py-3">Who Generated</th>
                      <th className="px-4 py-3">Which Paper (Class &amp; Subject)</th>
                      <th className="px-4 py-3">Chapters &amp; Options</th>
                      <th className="px-4 py-3">Marks / Medium</th>
                      <th className="px-4 py-3 text-right">Inspect</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredPaperLogs.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 text-[11px] text-slate-500 whitespace-nowrap">
                          {new Date(p.createdAt).toLocaleString()}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">
                            {p.fullName || p.username}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            @{p.username}
                            {p.schoolName ? ` • ${p.schoolName}` : ""}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">
                            {p.className} — {p.subject}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {p.board}
                            {p.institutionName ? ` • ${p.institutionName}` : ""}
                          </div>
                        </td>
                        <td className="px-4 py-3 max-w-xs">
                          <div className="flex flex-wrap gap-1 mb-1">
                            {p.smartSyllabus && (
                              <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                                ALP Smart
                              </span>
                            )}
                            {p.includeBookB && (
                              <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-800">
                                +Book B
                              </span>
                            )}
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                              {p.selectedChapters.length} ch
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {p.selectedChapters.slice(0, 3).join(", ")}
                            {p.selectedChapters.length > 3
                              ? ` +${p.selectedChapters.length - 3} more`
                              : ""}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-extrabold text-slate-900">
                            {p.totalMarks} Marks
                          </div>
                          <div className="text-[11px] text-slate-500 capitalize">
                            {p.medium}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            disabled={loadingPaperId === p.id}
                            onClick={() => handleOpenPaper(p.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                          >
                            {loadingPaperId === p.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" />
                            )}
                            View Paper
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* ==================== TAB 2: LOGIN HISTORY ==================== */}
        {tab === "logins" && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold text-slate-500">
                Status:
              </span>
              {(["all", "success", "failed"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setLoginStatusFilter(st)}
                  className={
                    loginStatusFilter === st
                      ? "rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white capitalize"
                      : "rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 capitalize"
                  }
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-x-auto">
              {filteredLoginLogs.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500">
                  No login events recorded yet.
                </div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                    <tr>
                      <th className="px-4 py-3">Date &amp; Time</th>
                      <th className="px-4 py-3">User</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">IP Address</th>
                      <th className="px-4 py-3">Device / Browser</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredLoginLogs.map((l) => (
                      <tr key={l.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 text-[11px] text-slate-500 whitespace-nowrap">
                          {new Date(l.createdAt).toLocaleString()}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">
                            {l.fullName || l.username}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            @{l.username}
                            {l.schoolName ? ` • ${l.schoolName}` : ""}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={
                              l.role === "admin"
                                ? "rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-extrabold text-indigo-800 uppercase"
                                : "rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 uppercase"
                            }
                          >
                            {l.role}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {l.status === "success" ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                              <CheckCircle2 className="h-3 w-3" />
                              Success
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-800">
                              <ShieldAlert className="h-3 w-3" />
                              Failed
                            </span>
                          )}
                          {l.reason && (
                            <div className="text-[10px] text-slate-500 mt-0.5">
                              {l.reason}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-slate-700">
                          <span className="inline-flex items-center gap-1">
                            <Globe className="h-3 w-3 text-slate-400" />
                            {l.ipAddress || "—"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-[11px] text-slate-600">
                          <span className="inline-flex items-center gap-1">
                            <Monitor className="h-3 w-3 text-slate-400" />
                            {l.userAgent || "—"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* ==================== TAB 3: ALL ACTIVITY ==================== */}
        {tab === "activity" && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: "all", label: "All Events" },
                  { id: "auth", label: "Logins & Signups" },
                  { id: "paper", label: "Papers & Questions" },
                  { id: "payment", label: "Payments & Payouts" },
                  { id: "admin", label: "Admin & Settings" },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActivityCategory(c.id)}
                  className={
                    activityCategory === c.id
                      ? "rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white"
                      : "rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                  }
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                  <tr>
                    <th className="px-4 py-3">Date &amp; Time</th>
                    <th className="px-4 py-3">Event</th>
                    <th className="px-4 py-3">Actor</th>
                    <th className="px-4 py-3">Details</th>
                    <th className="px-4 py-3">IP / Device</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredActivityLogs.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 text-[11px] text-slate-500 whitespace-nowrap">
                        {new Date(a.createdAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="inline-flex rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-800">
                          {a.action}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 font-bold text-slate-900">
                        @{a.actorUsername}
                      </td>
                      <td className="px-4 py-2.5 text-slate-700">{a.details}</td>
                      <td className="px-4 py-2.5 text-[11px] text-slate-500 whitespace-nowrap">
                        {a.ipAddress ? (
                          <div>
                            <span className="font-mono">{a.ipAddress}</span>
                            {a.userAgent ? ` • ${a.userAgent}` : ""}
                          </div>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* GENERATED PAPER INSPECTOR MODAL */}
      {viewingPaper && (
        <div
          onClick={() => setViewingPaper(null)}
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-4xl w-full max-h-[88vh] flex flex-col shadow-2xl overflow-hidden"
          >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-extrabold text-slate-900">
                    {viewingPaper.className} — {viewingPaper.subject}
                  </h2>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                    {viewingPaper.totalMarks} Marks
                  </span>
                  <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-bold text-slate-700 capitalize">
                    {viewingPaper.medium}
                  </span>
                  {viewingPaper.smartSyllabus && (
                    <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-bold text-indigo-800">
                      ALP Smart Syllabus
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Generated by{" "}
                  <strong className="text-slate-800">
                    {viewingPaper.fullName} (@{viewingPaper.username})
                  </strong>{" "}
                  • {viewingPaper.board} •{" "}
                  {new Date(viewingPaper.createdAt).toLocaleString()} • Model:{" "}
                  <span className="font-mono">{viewingPaper.modelUsed}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingPaper(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-5 text-xs text-slate-800">
              {/* Chapters */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <div className="font-bold text-slate-700 mb-1">
                  Header: {viewingPaper.institutionName || "—"} •{" "}
                  {viewingPaper.testTitle || "—"}
                </div>
                <div className="text-slate-600">
                  <strong>Chapters ({viewingPaper.selectedChapters.length}):</strong>{" "}
                  {viewingPaper.selectedChapters.join(" • ") || "Full Book"}
                </div>
              </div>

              {/* MCQs */}
              {viewingPaper.paperSnapshot.mcqs.length > 0 && (
                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-800 border-b border-slate-200 pb-1 mb-2.5">
                    Objective MCQs ({viewingPaper.paperSnapshot.mcqs.length})
                  </h3>
                  <div className="space-y-2">
                    {viewingPaper.paperSnapshot.mcqs.map((m, idx) => (
                      <div
                        key={m.id}
                        className="rounded-lg border border-slate-200 p-2.5"
                      >
                        <div className="font-semibold text-slate-900">
                          {idx + 1}. {m.textEn || m.textUr}
                        </div>
                        {m.textEn && m.textUr && (
                          <div
                            dir="rtl"
                            className="font-exam-ur text-right text-slate-700 mt-0.5"
                          >
                            {m.textUr}
                          </div>
                        )}
                        <div className="mt-1 grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px] text-slate-600">
                          {(m.optionsEn[0] ? m.optionsEn : m.optionsUr).map(
                            (opt, oi) => (
                              <span
                                key={oi}
                                className={
                                  oi === m.correctIndex
                                    ? "font-bold text-emerald-700"
                                    : ""
                                }
                              >
                                ({String.fromCharCode(65 + oi)}) {opt}
                              </span>
                            )
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Short Questions */}
              {viewingPaper.paperSnapshot.shortSections.map((sec) => (
                <div key={sec.id}>
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-800 border-b border-slate-200 pb-1 mb-2">
                    Q.{sec.questionNumber}: {sec.instructionEn || sec.instructionUr}{" "}
                    ({sec.questions.length} Qs)
                  </h3>
                  <ul className="space-y-1.5 pl-4 list-disc">
                    {sec.questions.map((sq) => (
                      <li key={sq.id}>
                        <span className="text-slate-900">
                          {sq.textEn || sq.textUr}
                        </span>
                        {sq.textEn && sq.textUr && (
                          <span
                            dir="rtl"
                            className="block font-exam-ur text-right text-slate-600"
                          >
                            {sq.textUr}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}

              {/* Translation Section */}
              {viewingPaper.paperSnapshot.translationSection?.enabled &&
                viewingPaper.paperSnapshot.translationSection.passages.length >
                  0 && (
                  <div>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-800 border-b border-slate-200 pb-1 mb-2">
                      Translation Passages (English → Urdu)
                    </h3>
                    <div className="space-y-2">
                      {viewingPaper.paperSnapshot.translationSection.passages.map(
                        (tp, i) => (
                          <div
                            key={tp.id}
                            className="rounded-lg border border-slate-200 p-2.5"
                          >
                            <strong>({String.fromCharCode(97 + i)})</strong>{" "}
                            {tp.paragraphEn}
                          </div>
                        )
                      )}
                    </div>
                  </div>
                )}

              {/* Long Questions */}
              {viewingPaper.paperSnapshot.longSection.enabled &&
                viewingPaper.paperSnapshot.longSection.questions.length > 0 && (
                  <div>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-800 border-b border-slate-200 pb-1 mb-2">
                      Long Questions (
                      {viewingPaper.paperSnapshot.longSection.questions.length})
                    </h3>
                    <div className="space-y-2">
                      {viewingPaper.paperSnapshot.longSection.questions.map(
                        (lq) => (
                          <div
                            key={lq.id}
                            className="rounded-lg border border-slate-200 p-2.5"
                          >
                            <div>
                              <strong>Q.{lq.questionNumber} (a):</strong>{" "}
                              {lq.partAEn || lq.partAUr}
                            </div>
                            {(lq.partBEn || lq.partBUr) && (
                              <div className="mt-1">
                                <strong>(b):</strong> {lq.partBEn || lq.partBUr}
                              </div>
                            )}
                          </div>
                        )
                      )}
                    </div>
                  </div>
                )}

              {/* Book B Sections */}
              {viewingPaper.paperSnapshot.bookBSections &&
                viewingPaper.paperSnapshot.bookBSections.length > 0 && (
                  <div>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-indigo-800 border-b border-slate-200 pb-1 mb-2">
                      Book B / Grammar &amp; Composition (
                      {viewingPaper.paperSnapshot.bookBSections.length} sections)
                    </h3>
                    <div className="space-y-2">
                      {viewingPaper.paperSnapshot.bookBSections.map((b) => (
                        <div
                          key={b.id}
                          className="rounded-lg border border-slate-200 p-2.5"
                        >
                          <div className="font-bold text-slate-900">
                            Q.{b.questionNumber}: {b.topic} ({b.marks} marks)
                          </div>
                          {b.passageText && (
                            <p className="mt-1 text-slate-600 italic">
                              {b.passageText}
                            </p>
                          )}
                          <ul className="mt-1 space-y-1 pl-4 list-disc">
                            {b.items.map((it) => (
                              <li key={it.id}>{it.textUr || it.textEn}</li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

