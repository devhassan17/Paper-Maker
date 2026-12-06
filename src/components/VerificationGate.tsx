"use client";

import React, { useEffect, useState } from "react";
import { Heart, Lock, Sparkles, Unlock } from "lucide-react";

const VERIFIED_STORAGE_KEY = "bise_paper_maker_ayesha_verified_v1";

function isCorrectCount(input: string): boolean {
  const cleaned = input.trim().toLowerCase();
  if (!cleaned) return false;
  return (
    /(^|\s)(4|۴|four|char|chaar)(\s|$)/.test(cleaned) ||
    cleaned.startsWith("4")
  );
}

function isCorrectNames(input: string): boolean {
  const cleaned = input.trim().toLowerCase();
  if (!cleaned) return false;

  const hasChunna = /ch+u+n+a+/.test(cleaned);
  const hasMunna = /m+u+n+a+/.test(cleaned);
  const hasPari = /p+a+r+i+/.test(cleaned);
  const hasGuria = /g+u+[rd]+i+y*a+/.test(cleaned);

  return hasChunna && hasMunna && hasPari && hasGuria;
}

interface VerificationGateProps {
  children: React.ReactNode;
}

export function VerificationGate({ children }: VerificationGateProps) {
  const [checkedStorage, setCheckedStorage] = useState(false);
  const [verified, setVerified] = useState(false);

  const [countAnswer, setCountAnswer] = useState("");
  const [namesAnswer, setNamesAnswer] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        const saved = localStorage.getItem(VERIFIED_STORAGE_KEY);
        if (saved === "true") {
          setVerified(true);
        }
      } catch {
        // Ignore storage errors
      }
      setCheckedStorage(true);
    }, 0);

    return () => window.clearTimeout(id);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const countOk = isCorrectCount(countAnswer);
    const namesOk = isCorrectNames(namesAnswer);

    if (!countOk && !namesOk) {
      setError("Dono jawab ghalat hain! Sahi se soch kar dobara likhein 😉");
      return;
    }
    if (!countOk) {
      setError("Pehla sawal ghalat hai — Ali Hassan ky kitny bachy hain? 🤔");
      return;
    }
    if (!namesOk) {
      setError("Doosra sawal ghalat hai — charon bacho ky sahi name likhein ❤️");
      return;
    }

    try {
      localStorage.setItem(VERIFIED_STORAGE_KEY, "true");
    } catch {
      // Ignore storage errors
    }
    setVerified(true);
  };

  if (verified) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-rose-50 via-white to-emerald-50 p-4">
      <div className="w-full max-w-md rounded-3xl border border-rose-200/80 bg-white/95 p-7 sm:p-8 shadow-2xl shadow-rose-200/40 backdrop-blur-sm">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="mx-auto mb-3.5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-lg shadow-rose-500/25">
            <Heart className="h-7 w-7 fill-current" />
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700 mb-2">
            <Lock className="h-3 w-3" />
            Only For Ayesha Hassan ❤️
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Quick Verification
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500">
            Aage jane se pehle in 2 sawalon ky sahi jawab dein
          </p>
        </div>

        {!checkedStorage ? (
          <div className="py-10 flex items-center justify-center text-xs text-slate-400">
            Loading...
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Question 1 */}
            <div>
              <label
                htmlFor="q1-count"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                1. Ali Hassan ky kitny bachy hain?
              </label>
              <input
                id="q1-count"
                type="text"
                value={countAnswer}
                onChange={(e) => {
                  setCountAnswer(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Apna jawab likhein..."
                autoComplete="off"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20 transition"
              />
            </div>

            {/* Question 2 */}
            <div>
              <label
                htmlFor="q2-names"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                2. Unka name kya hai?
              </label>
              <input
                id="q2-names"
                type="text"
                value={namesAnswer}
                onChange={(e) => {
                  setNamesAnswer(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Charon ky name likhein..."
                autoComplete="off"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20 transition"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 px-4 py-3 text-sm font-bold text-white shadow-md shadow-rose-500/25 hover:from-rose-600 hover:to-pink-700 active:scale-[0.99] transition"
            >
              <Unlock className="h-4 w-4" />
              Verify &amp; Open Paper Maker
              <Sparkles className="h-4 w-4" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

