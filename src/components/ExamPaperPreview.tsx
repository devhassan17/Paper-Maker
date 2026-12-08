"use client";

import React, { useState } from "react";
import {
  Check,
  Edit3,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import {
  BookBSection,
  GeneratedPaper,
  LongQuestion,
  McqQuestion,
  ShortQuestion,
  TranslationPassage,
} from "@/types/paper";

let customIdCounter = 0;
function makeCustomId(prefix: string): string {
  customIdCounter += 1;
  return `${prefix}-${customIdCounter}-${Math.random().toString(36).slice(2, 7)}`;
}

const OPTION_LETTERS = ["A", "B", "C", "D"] as const;
const ROMAN_NUMERALS = [
  "i",
  "ii",
  "iii",
  "iv",
  "v",
  "vi",
  "vii",
  "viii",
  "ix",
  "x",
  "xi",
  "xii",
  "xiii",
  "xiv",
  "xv",
  "xvi",
  "xvii",
  "xviii",
  "xix",
  "xx",
];

function toRoman(index: number): string {
  return ROMAN_NUMERALS[index] || String(index + 1);
}

interface ExamPaperPreviewProps {
  paper: GeneratedPaper;
  onUpdatePaper: (updated: GeneratedPaper) => void;
  onRegenerateQuestion: (
    kind: "mcq" | "short" | "long" | "translation" | "bookB",
    id: string,
    sectionId?: string
  ) => Promise<void>;
  regeneratingId: string | null;
  showSourceTags: boolean;
  showAnswerKey: boolean;
  compactMode?: boolean;
  paperRef: React.RefObject<HTMLDivElement | null>;
  answerKeyRef: React.RefObject<HTMLDivElement | null>;
}

export function ExamPaperPreview({
  paper,
  onUpdatePaper,
  onRegenerateQuestion,
  regeneratingId,
  showSourceTags,
  showAnswerKey,
  compactMode = true,
  paperRef,
  answerKeyRef,
}: ExamPaperPreviewProps) {
  const { config } = paper;
  const medium = config.medium;
  const isUrduOnly = medium === "urdu";
  const isEnglishOnly = medium === "english";
  const isBilingual = medium === "bilingual";

  // Editing state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftMcq, setDraftMcq] = useState<McqQuestion | null>(null);
  const [draftShort, setDraftShort] = useState<{
    sectionId: string;
    q: ShortQuestion;
  } | null>(null);
  const [draftLong, setDraftLong] = useState<LongQuestion | null>(null);
  const [draftTranslation, setDraftTranslation] =
    useState<TranslationPassage | null>(null);
  const [draftBookB, setDraftBookB] = useState<BookBSection | null>(null);

  const startEditBookB = (sec: BookBSection) => {
    setEditingId(sec.id);
    setDraftBookB({
      ...sec,
      items: sec.items.map((it) => ({ ...it })),
    });
    setDraftMcq(null);
    setDraftShort(null);
    setDraftLong(null);
    setDraftTranslation(null);
  };

  const saveEditBookB = () => {
    if (!draftBookB) return;
    onUpdatePaper({
      ...paper,
      bookBSections: (paper.bookBSections ?? []).map((sec) =>
        sec.id === draftBookB.id ? draftBookB : sec
      ),
    });
    setEditingId(null);
    setDraftBookB(null);
  };

  const deleteBookB = (id: string) => {
    const nextSections = (paper.bookBSections ?? []).filter((s) => s.id !== id);
    const removed = (paper.bookBSections ?? []).find((s) => s.id === id);
    const removedMarks = removed?.marks ?? 0;
    onUpdatePaper({
      ...paper,
      bookBSections: nextSections,
      subjectiveMarks: Math.max(0, paper.subjectiveMarks - removedMarks),
      totalMarks: Math.max(0, paper.totalMarks - removedMarks),
    });
  };

  const startEditTranslation = (p: TranslationPassage) => {
    setEditingId(p.id);
    setDraftTranslation({ ...p });
    setDraftMcq(null);
    setDraftShort(null);
    setDraftLong(null);
  };

  const saveEditTranslation = () => {
    if (!draftTranslation || !paper.translationSection) return;
    onUpdatePaper({
      ...paper,
      translationSection: {
        ...paper.translationSection,
        passages: paper.translationSection.passages.map((p) =>
          p.id === draftTranslation.id ? draftTranslation : p
        ),
      },
    });
    setEditingId(null);
    setDraftTranslation(null);
  };

  const deleteTranslation = (id: string) => {
    if (!paper.translationSection) return;
    onUpdatePaper({
      ...paper,
      translationSection: {
        ...paper.translationSection,
        passages: paper.translationSection.passages.filter((p) => p.id !== id),
      },
    });
  };

  const addTranslation = () => {
    if (!paper.translationSection) return;
    const newPassage: TranslationPassage = {
      id: makeCustomId("trans-custom"),
      paragraphEn: "Enter English textbook paragraph for Urdu translation here.",
      urduTranslation: "اردو ترجمہ یہاں تحریر کریں۔",
      chapter: config.selectedChapters[0]?.split(":")[0] || "Textbook",
      source: "in-chapter",
    };
    onUpdatePaper({
      ...paper,
      translationSection: {
        ...paper.translationSection,
        passages: [...paper.translationSection.passages, newPassage],
      },
    });
    startEditTranslation(newPassage);
  };

  const startEditMcq = (q: McqQuestion) => {
    setEditingId(q.id);
    setDraftMcq({
      ...q,
      optionsEn: [...q.optionsEn] as [string, string, string, string],
      optionsUr: [...q.optionsUr] as [string, string, string, string],
    });
    setDraftShort(null);
    setDraftLong(null);
  };

  const saveEditMcq = () => {
    if (!draftMcq) return;
    onUpdatePaper({
      ...paper,
      mcqs: paper.mcqs.map((m) => (m.id === draftMcq.id ? draftMcq : m)),
    });
    setEditingId(null);
    setDraftMcq(null);
  };

  const deleteMcq = (id: string) => {
    const nextMcqs = paper.mcqs.filter((m) => m.id !== id);
    const objectiveMarks = nextMcqs.length * config.mcq.marksPerQuestion;
    onUpdatePaper({
      ...paper,
      mcqs: nextMcqs,
      objectiveMarks,
      totalMarks: objectiveMarks + paper.subjectiveMarks,
    });
  };

  const addMcq = () => {
    const newQ: McqQuestion = {
      id: makeCustomId("mcq-custom"),
      textEn: isUrduOnly ? "" : "Enter new multiple choice question here:",
      textUr: isEnglishOnly ? "" : "نیا معروضی سوال یہاں تحریر کریں:",
      optionsEn: isUrduOnly
        ? ["", "", "", ""]
        : ["Option A", "Option B", "Option C", "Option D"],
      optionsUr: isEnglishOnly
        ? ["", "", "", ""]
        : ["آپشن A", "آپشن B", "آپشن C", "آپشن D"],
      correctIndex: 0,
      chapter: config.selectedChapters[0]?.split(":")[0] || "Custom",
      source: config.questionSource === "in-chapter" ? "in-chapter" : "exercise",
    };
    const nextMcqs = [...paper.mcqs, newQ];
    const objectiveMarks = nextMcqs.length * config.mcq.marksPerQuestion;
    onUpdatePaper({
      ...paper,
      mcqs: nextMcqs,
      objectiveMarks,
      totalMarks: objectiveMarks + paper.subjectiveMarks,
    });
    startEditMcq(newQ);
  };

  const startEditShort = (sectionId: string, q: ShortQuestion) => {
    setEditingId(q.id);
    setDraftShort({ sectionId, q: { ...q } });
    setDraftMcq(null);
    setDraftLong(null);
  };

  const saveEditShort = () => {
    if (!draftShort) return;
    onUpdatePaper({
      ...paper,
      shortSections: paper.shortSections.map((sec) =>
        sec.id === draftShort.sectionId
          ? {
            ...sec,
            questions: sec.questions.map((q) =>
              q.id === draftShort.q.id ? draftShort.q : q
            ),
          }
          : sec
      ),
    });
    setEditingId(null);
    setDraftShort(null);
  };

  const deleteShort = (sectionId: string, id: string) => {
    onUpdatePaper({
      ...paper,
      shortSections: paper.shortSections.map((sec) =>
        sec.id === sectionId
          ? { ...sec, questions: sec.questions.filter((q) => q.id !== id) }
          : sec
      ),
    });
  };

  const addShort = (sectionId: string) => {
    const newQ: ShortQuestion = {
      id: makeCustomId("short-custom"),
      textEn: isUrduOnly ? "" : "Enter new short question here.",
      textUr: isEnglishOnly ? "" : "نیا مختصر سوال یہاں تحریر کریں۔",
      chapter: config.selectedChapters[0]?.split(":")[0] || "Custom",
      source: config.questionSource === "in-chapter" ? "in-chapter" : "exercise",
    };
    onUpdatePaper({
      ...paper,
      shortSections: paper.shortSections.map((sec) =>
        sec.id === sectionId
          ? { ...sec, questions: [...sec.questions, newQ] }
          : sec
      ),
    });
    startEditShort(sectionId, newQ);
  };

  const startEditLong = (q: LongQuestion) => {
    setEditingId(q.id);
    setDraftLong({ ...q });
    setDraftMcq(null);
    setDraftShort(null);
  };

  const saveEditLong = () => {
    if (!draftLong) return;
    onUpdatePaper({
      ...paper,
      longSection: {
        ...paper.longSection,
        questions: paper.longSection.questions.map((q) =>
          q.id === draftLong.id ? draftLong : q
        ),
      },
    });
    setEditingId(null);
    setDraftLong(null);
  };

  const deleteLong = (id: string) => {
    onUpdatePaper({
      ...paper,
      longSection: {
        ...paper.longSection,
        questions: paper.longSection.questions.filter((q) => q.id !== id),
      },
    });
  };

  const addLong = () => {
    const nextNum =
      paper.longSection.questions.length > 0
        ? paper.longSection.questions[paper.longSection.questions.length - 1]
          .questionNumber + 1
        : (paper.mcqs.length > 0 ? 2 : 1) + paper.shortSections.length;

    const newQ: LongQuestion = {
      id: makeCustomId("long-custom"),
      questionNumber: nextNum,
      hasSubParts: config.long.hasSubParts,
      partAEn: isUrduOnly ? "" : "Enter Part (a) detailed question here.",
      partAUr: isEnglishOnly ? "" : "حصہ (الف) تفصیلی سوال یہاں تحریر کریں۔",
      partAMarks: config.long.hasSubParts
        ? config.long.partAMarks
        : config.long.marksPerQuestion,
      partBEn:
        config.long.hasSubParts && !isUrduOnly
          ? "Enter Part (b) numerical or sub-question here."
          : "",
      partBUr:
        config.long.hasSubParts && !isEnglishOnly
          ? "حصہ (ب) عددی یا ذیلی سوال یہاں تحریر کریں۔"
          : "",
      partBMarks: config.long.hasSubParts ? config.long.partBMarks : 0,
      chapter: config.selectedChapters[0]?.split(":")[0] || "Custom",
      source: config.questionSource === "in-chapter" ? "in-chapter" : "exercise",
    };

    onUpdatePaper({
      ...paper,
      longSection: {
        ...paper.longSection,
        enabled: true,
        questions: [...paper.longSection.questions, newQ],
      },
    });
    startEditLong(newQ);
  };

  const renderSourceBadge = (
    source: "exercise" | "in-chapter",
    chapter?: string
  ) => {
    if (!showSourceTags) return null;
    return (
      <span className="inline-flex items-center gap-1 ml-1.5 align-middle font-sans">
        <span
          className={`rounded px-1.5 py-0.2 text-[9px] font-semibold uppercase tracking-wide border ${source === "exercise"
            ? "border-emerald-300 bg-emerald-50 text-emerald-800"
            : "border-amber-300 bg-amber-50 text-amber-800"
            }`}
        >
          {source === "exercise" ? "Exercise" : "In-Chapter"}
        </span>
        {chapter && (
          <span className="rounded bg-slate-100 border border-slate-200 px-1.5 py-0.2 text-[9px] font-medium text-slate-600">
            {chapter}
          </span>
        )}
      </span>
    );
  };

  return (
    <div className="space-y-8 pb-12">
      {/* MAIN A4 EXAM PAPER SHEET (shown only on Question Paper tab) */}
      {!showAnswerKey && (
        <div
          ref={paperRef}
          className={`exam-paper-sheet relative overflow-hidden mx-auto w-full max-w-[210mm] min-h-[297mm] bg-white text-black shadow-xl ring-1 ring-slate-200 px-4 py-5 sm:px-10 sm:py-9 ${isUrduOnly ? "font-exam-ur" : "font-exam-en"
            } ${compactMode ? "exam-compact" : ""}`}
          dir={isUrduOnly ? "rtl" : "ltr"}
        >
          {/* Optional Centered Logo & Text Watermark */}
          {(config.watermarkLogo || config.watermarkText.trim()) && (
            <div
              aria-hidden="true"
              className="pointer-events-none select-none absolute inset-0 flex flex-col items-center justify-center gap-3 overflow-hidden"
              style={{
                opacity: Math.max(
                  0.03,
                  Math.min(0.35, (config.watermarkOpacity ?? 10) / 100)
                ),
              }}
            >
              {config.watermarkLogo && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={config.watermarkLogo}
                  alt=""
                  style={{
                    width: `${config.watermarkSize ?? 280}px`,
                    maxWidth: "72%",
                    maxHeight: "55%",
                  }}
                  className="object-contain"
                />
              )}
              {config.watermarkText.trim() && (
                <span
                  className={
                    config.watermarkLogo
                      ? "whitespace-nowrap text-3xl sm:text-4xl font-black uppercase tracking-[0.2em] text-slate-900 font-sans"
                      : "-rotate-35 whitespace-nowrap text-5xl sm:text-6xl font-black uppercase tracking-[0.2em] text-slate-900 font-sans"
                  }
                >
                  {config.watermarkText}
                </span>
              )}
            </div>
          )}

          {/* OFFICIAL EXAM HEADER (supports Classic BISE, Academy Modern & School Formal designs) */}
          <header
            className={
              config.paperDesignStyle === "academy-modern"
                ? "relative border-2 border-black rounded-xl overflow-hidden mb-5"
                : config.paperDesignStyle === "school-double"
                  ? "relative border-4 border-double border-black p-3.5 mb-5"
                  : "relative border-2 border-black p-3.5 mb-5"
            }
          >
            <div
              className={
                config.paperDesignStyle === "academy-modern"
                  ? "bg-slate-900 text-white px-4 py-3 text-center"
                  : config.paperDesignStyle === "school-double"
                    ? "border-b-2 border-double border-black pb-2.5 text-center"
                    : "border-b border-black pb-2.5 text-center"
              }
            >
              <h1 className="text-xl sm:text-2xl font-bold uppercase tracking-wide leading-tight">
                {config.institutionName || "EXAMINATION PAPER"}
              </h1>
              {config.institutionSubtitle && (
                <p
                  className={
                    config.paperDesignStyle === "academy-modern"
                      ? "text-xs sm:text-sm font-medium mt-0.5 text-slate-200"
                      : "text-xs sm:text-sm font-medium mt-0.5 text-slate-800"
                  }
                >
                  {config.institutionSubtitle}
                </p>
              )}
              <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 text-xs sm:text-sm font-semibold">
                <span>{config.board}</span>
                <span>•</span>
                <span>{config.className}</span>
                <span>•</span>
                <span>{config.subject}</span>
              </div>
            </div>

            <div
              className={
                config.paperDesignStyle === "academy-modern"
                  ? "px-3.5 pb-3"
                  : ""
              }
            >

              {/* Meta Bar: Time, Marks, Date */}
              <div
                className="grid grid-cols-3 gap-2 pt-2 text-xs sm:text-[13px] font-semibold"
                dir={isUrduOnly ? "rtl" : "ltr"}
              >
                <div className={isUrduOnly ? "text-right" : "text-left"}>
                  {isUrduOnly ? (
                    <span>وقت: {config.timeAllowed}</span>
                  ) : (
                    <span>Time Allowed: {config.timeAllowed}</span>
                  )}
                </div>
                <div className="text-center">
                  {isUrduOnly ? (
                    <span>تاریخ: {config.date}</span>
                  ) : (
                    <span>Date: {config.date}</span>
                  )}
                </div>
                <div className={isUrduOnly ? "text-left" : "text-right"}>
                  {isUrduOnly ? (
                    <span>کل نمبر: {paper.totalMarks}</span>
                  ) : (
                    <span>Total Marks: {paper.totalMarks}</span>
                  )}
                </div>
              </div>

              {/* Syllabus Scope Line */}
              {(config.selectedChapters.length > 0 ||
                config.customTopics ||
                config.smartSyllabus) && (
                  <div className="mt-2 border-t border-dashed border-slate-400 pt-1.5 text-[11px] text-slate-700 text-center">
                    <span className="font-semibold">
                      {isUrduOnly ? "نصاب: " : "Syllabus: "}
                    </span>
                    {config.smartSyllabus && (
                      <span className="font-bold">
                        {isUrduOnly
                          ? "سمارٹ سلیبس (ALP) • "
                          : "Smart Syllabus (ALP / PECTAA) • "}
                      </span>
                    )}
                    {config.includeBookB && /english|urdu/i.test(config.subject) && (
                      <span className="font-bold">
                        {/urdu/i.test(config.subject)
                          ? "اردو ب (قواعد و انشاء) شامل • "
                          : "+ English B (Grammar & Composition) • "}
                      </span>
                    )}
                    {config.selectedChapters.length > 0
                      ? config.selectedChapters
                        .map((c) => c.split(":")[0])
                        .join(", ")
                      : ""}
                    {config.customTopics
                      ? `${config.selectedChapters.length > 0 ? " | " : ""}${config.customTopics}`
                      : ""}
                  </div>
                )}

              {/* Student Info Strip */}
              {config.showStudentFields && (
                <div className="mt-2.5 border-t border-black pt-2.5 grid grid-cols-3 gap-4 text-xs sm:text-[13px] font-medium">
                  <div className="flex items-end gap-1.5">
                    <span className="shrink-0">
                      {isUrduOnly ? "نام طالب علم:" : "Student Name:"}
                    </span>
                    <span className="flex-1 border-b border-black/70 h-4" />
                  </div>
                  <div className="flex items-end gap-1.5">
                    <span className="shrink-0">
                      {isUrduOnly ? "رول نمبر:" : "Roll No:"}
                    </span>
                    <span className="flex-1 border-b border-black/70 h-4" />
                  </div>
                  <div className="flex items-end gap-1.5">
                    <span className="shrink-0">
                      {isUrduOnly ? "سیکشن:" : "Section:"}
                    </span>
                    <span className="flex-1 border-b border-black/70 h-4" />
                  </div>
                </div>
              )}
            </div>
          </header>

          {/* ==================== OBJECTIVE PART (MCQs) ==================== */}
          {paper.mcqs.length > 0 && (
            <section className="mb-6">
              <div className="compact-sec-bar flex items-center justify-between border-y-2 border-black bg-slate-100/80 px-3 py-1.5 mb-3">
                <div className="text-sm font-bold uppercase tracking-wide">
                  {isUrduOnly ? (
                    <span>حصہ معروضی (Objective Type)</span>
                  ) : isBilingual ? (
                    <span>
                      OBJECTIVE PART{" "}
                      <span className="font-exam-ur font-bold ml-2 text-sm">
                        (حصہ معروضی)
                      </span>
                    </span>
                  ) : (
                    <span>OBJECTIVE PART — MULTIPLE CHOICE QUESTIONS</span>
                  )}
                </div>
                <div className="text-xs sm:text-sm font-bold">
                  {isUrduOnly
                    ? `(${paper.mcqs.length} × ${config.mcq.marksPerQuestion} = ${paper.objectiveMarks})`
                    : `Marks: ${paper.mcqs.length} × ${config.mcq.marksPerQuestion} = ${paper.objectiveMarks}`}
                </div>
              </div>

              <div className="mb-2.5 text-xs sm:text-[13px] flex flex-wrap items-center justify-between gap-2">
                {!isUrduOnly && (
                  <p className="font-semibold">
                    Q.1: Choose the correct option from the four possible answers
                    given below each question.
                  </p>
                )}
                {!isEnglishOnly && (
                  <p
                    className="font-exam-ur text-[13px] font-semibold text-right ml-auto"
                    dir="rtl"
                  >
                    سوال نمبر 1: ہر سوال کے چار ممکنہ جوابات دیے گئے ہیں۔ درست جواب
                    کے گرد دائرہ لگائیں۔
                  </p>
                )}
              </div>

              <div className="divide-y divide-slate-300 border border-black">
                {paper.mcqs.map((q, idx) => {
                  const isEditing = editingId === q.id && draftMcq;
                  const isBusy = regeneratingId === q.id;

                  if (isEditing && draftMcq) {
                    return (
                      <div
                        key={q.id}
                        className="p-3 bg-emerald-50/60 space-y-2.5 font-sans text-xs no-print"
                        dir="ltr"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-emerald-900">
                            Editing MCQ #{idx + 1}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={saveEditMcq}
                              className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-white font-semibold hover:bg-emerald-700"
                            >
                              <Check className="h-3.5 w-3.5" /> Save
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(null);
                                setDraftMcq(null);
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-slate-700 hover:bg-slate-100"
                            >
                              <X className="h-3.5 w-3.5" /> Cancel
                            </button>
                          </div>
                        </div>
                        {!isUrduOnly && (
                          <input
                            type="text"
                            value={draftMcq.textEn}
                            onChange={(e) =>
                              setDraftMcq({ ...draftMcq, textEn: e.target.value })
                            }
                            placeholder="Question in English"
                            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                          />
                        )}
                        {!isEnglishOnly && (
                          <input
                            type="text"
                            dir="rtl"
                            value={draftMcq.textUr}
                            onChange={(e) =>
                              setDraftMcq({ ...draftMcq, textUr: e.target.value })
                            }
                            placeholder="سوال اردو میں"
                            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-exam-ur"
                          />
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {OPTION_LETTERS.map((letter, oIdx) => (
                            <div
                              key={letter}
                              className="rounded border border-slate-200 bg-white p-2 space-y-1"
                            >
                              <label className="flex items-center gap-1.5 text-[11px] font-semibold">
                                <input
                                  type="radio"
                                  name={`correct-${q.id}`}
                                  checked={draftMcq.correctIndex === oIdx}
                                  onChange={() =>
                                    setDraftMcq({
                                      ...draftMcq,
                                      correctIndex: oIdx,
                                    })
                                  }
                                />
                                Option ({letter}){" "}
                                {draftMcq.correctIndex === oIdx && (
                                  <span className="text-emerald-700">
                                    ✓ Correct
                                  </span>
                                )}
                              </label>
                              {!isUrduOnly && (
                                <input
                                  type="text"
                                  value={draftMcq.optionsEn[oIdx]}
                                  onChange={(e) => {
                                    const next = [...draftMcq.optionsEn] as [
                                      string,
                                      string,
                                      string,
                                      string,
                                    ];
                                    next[oIdx] = e.target.value;
                                    setDraftMcq({ ...draftMcq, optionsEn: next });
                                  }}
                                  className="w-full rounded border border-slate-200 px-2 py-1 text-xs"
                                />
                              )}
                              {!isEnglishOnly && (
                                <input
                                  type="text"
                                  dir="rtl"
                                  value={draftMcq.optionsUr[oIdx]}
                                  onChange={(e) => {
                                    const next = [...draftMcq.optionsUr] as [
                                      string,
                                      string,
                                      string,
                                      string,
                                    ];
                                    next[oIdx] = e.target.value;
                                    setDraftMcq({ ...draftMcq, optionsUr: next });
                                  }}
                                  className="w-full rounded border border-slate-200 px-2 py-1 text-xs font-exam-ur"
                                />
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={q.id}
                      className="compact-mcq-row group relative px-3 py-2 avoid-break hover:bg-slate-50/70 transition"
                    >
                      {/* Hover Action Toolbar */}
                      <div className="no-print opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition absolute right-2 top-1.5 z-10 flex items-center gap-1 rounded-lg border border-slate-200 bg-white/95 p-0.5 shadow-sm font-sans">
                        <button
                          type="button"
                          onClick={() => startEditMcq(q)}
                          title="Edit question"
                          className="rounded p-1 text-slate-600 hover:bg-slate-100 hover:text-emerald-700"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRegenerateQuestion("mcq", q.id)}
                          disabled={isBusy}
                          title="Regenerate this MCQ with Gemini AI"
                          className="rounded p-1 text-slate-600 hover:bg-slate-100 hover:text-indigo-700 disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <RefreshCw className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteMcq(q.id)}
                          title="Delete question"
                          className="rounded p-1 text-slate-600 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {/* Question Stem */}
                      {isBilingual ? (
                        <div className="compact-text grid grid-cols-12 gap-2.5 items-baseline text-[13.5px]">
                          <div className="col-span-6 text-left">
                            <span className="font-bold mr-1.5">{idx + 1}.</span>
                            <span>{q.textEn}</span>
                            {renderSourceBadge(q.source, q.chapter)}
                          </div>
                          <div
                            className="compact-text-ur col-span-6 text-right font-exam-ur text-[13.5px]"
                            dir="rtl"
                          >
                            <span className="font-bold ml-1.5">{idx + 1}۔</span>
                            <span>{q.textUr}</span>
                          </div>
                        </div>
                      ) : isUrduOnly ? (
                        <div className="compact-text-ur text-[14px] text-right" dir="rtl">
                          <span className="font-bold ml-1.5">{idx + 1}۔</span>
                          <span>{q.textUr}</span>
                          {renderSourceBadge(q.source, q.chapter)}
                        </div>
                      ) : (
                        <div className="compact-text text-[14px]">
                          <span className="font-bold mr-1.5">{idx + 1}.</span>
                          <span>{q.textEn}</span>
                          {renderSourceBadge(q.source, q.chapter)}
                        </div>
                      )}

                      {/* 4 Options Row */}
                      <div className="compact-options mt-1.5 grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-1 text-[13px]">
                        {OPTION_LETTERS.map((letter, oIdx) => {
                          const enOpt = q.optionsEn[oIdx];
                          const urOpt = q.optionsUr[oIdx];
                          const sameText =
                            enOpt?.trim().toLowerCase() ===
                            urOpt?.trim().toLowerCase();
                          return (
                            <div
                              key={letter}
                              className={`flex items-baseline gap-1.5 ${isUrduOnly ? "justify-start" : ""
                                }`}
                            >
                              <span className="font-bold text-xs shrink-0">
                                ({letter})
                              </span>
                              {isBilingual ? (
                                <span className="leading-snug">
                                  <span>{enOpt}</span>
                                  {!sameText && urOpt && (
                                    <span
                                      className="font-exam-ur text-[12.5px] ml-1.5 inline-block"
                                      dir="rtl"
                                    >
                                      {urOpt}
                                    </span>
                                  )}
                                </span>
                              ) : isUrduOnly ? (
                                <span className="font-exam-ur text-[13px]">
                                  {urOpt || enOpt}
                                </span>
                              ) : (
                                <span>{enOpt}</span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="no-print mt-2 flex justify-end">
                <button
                  type="button"
                  onClick={addMcq}
                  className="inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-600 hover:border-emerald-500 hover:text-emerald-700 font-sans transition"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Custom MCQ
                </button>
              </div>
            </section>
          )}

          {/* ==================== SUBJECTIVE PART-I (SHORT QUESTIONS) ==================== */}
          {paper.shortSections.length > 0 && (
            <section className="mb-6">
              <div className="compact-sec-bar flex items-center justify-between border-y-2 border-black bg-slate-100/80 px-3 py-1.5 mb-3">
                <div className="text-sm font-bold uppercase tracking-wide">
                  {isUrduOnly ? (
                    <span>حصہ انشائیہ — مختصر سوالات (Subjective Part-I)</span>
                  ) : isBilingual ? (
                    <span>
                      SUBJECTIVE PART-I — SHORT QUESTIONS{" "}
                      <span className="font-exam-ur font-bold ml-2 text-sm">
                        (حصہ انشائیہ اول — مختصر سوالات)
                      </span>
                    </span>
                  ) : (
                    <span>SUBJECTIVE PART-I — SHORT QUESTIONS</span>
                  )}
                </div>
                <div className="text-xs sm:text-sm font-bold">
                  {isUrduOnly
                    ? `کل نمبر: ${paper.shortSections.reduce((s, sec) => s + Math.min(sec.attemptCount, sec.questions.length) * sec.marksPerQuestion, 0)}`
                    : `Marks: ${paper.shortSections.reduce((s, sec) => s + Math.min(sec.attemptCount, sec.questions.length) * sec.marksPerQuestion, 0)}`}
                </div>
              </div>

              <div className="space-y-5">
                {paper.shortSections.map((sec) => {
                  const secTotal =
                    Math.min(sec.attemptCount, sec.questions.length) *
                    sec.marksPerQuestion;
                  return (
                    <div key={sec.id} className="space-y-2">
                      {/* Short Section Header */}
                      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-black pb-1">
                        {isBilingual ? (
                          <div className="flex-1 flex flex-wrap items-baseline justify-between gap-2">
                            <span className="text-[13.5px] font-bold">
                              Q.{sec.questionNumber}: {sec.instructionEn}
                            </span>
                            <span
                              className="font-exam-ur text-[13.5px] font-bold"
                              dir="rtl"
                            >
                              سوال نمبر {sec.questionNumber}: {sec.instructionUr}
                            </span>
                          </div>
                        ) : isUrduOnly ? (
                          <span className="text-[14px] font-bold">
                            سوال نمبر {sec.questionNumber}: {sec.instructionUr}
                          </span>
                        ) : (
                          <span className="text-[14px] font-bold">
                            Q.{sec.questionNumber}: {sec.instructionEn}
                          </span>
                        )}
                        <span className="text-xs font-bold shrink-0">
                          ({sec.attemptCount} × {sec.marksPerQuestion} ={" "}
                          {secTotal})
                        </span>
                      </div>

                      {/* Short Questions List — 2-column grid in Compact single-medium mode to cut space in half! */}
                      <div
                        className={
                          compactMode && !isBilingual
                            ? "compact-sq-grid"
                            : "space-y-1"
                        }
                      >
                        {sec.questions.map((q, qIdx) => {
                          const isEditing =
                            editingId === q.id && draftShort?.q.id === q.id;
                          const isBusy = regeneratingId === q.id;

                          if (isEditing && draftShort) {
                            return (
                              <div
                                key={q.id}
                                className="p-2.5 rounded-lg border border-emerald-300 bg-emerald-50/60 space-y-2 font-sans text-xs no-print"
                                dir="ltr"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="font-bold text-emerald-900">
                                    Editing Short Q ({toRoman(qIdx)})
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={saveEditShort}
                                      className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-white font-semibold"
                                    >
                                      <Check className="h-3.5 w-3.5" /> Save
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingId(null);
                                        setDraftShort(null);
                                      }}
                                      className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-slate-700"
                                    >
                                      <X className="h-3.5 w-3.5" /> Cancel
                                    </button>
                                  </div>
                                </div>
                                {!isUrduOnly && (
                                  <textarea
                                    rows={2}
                                    value={draftShort.q.textEn}
                                    onChange={(e) =>
                                      setDraftShort({
                                        ...draftShort,
                                        q: {
                                          ...draftShort.q,
                                          textEn: e.target.value,
                                        },
                                      })
                                    }
                                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                                  />
                                )}
                                {!isEnglishOnly && (
                                  <textarea
                                    rows={2}
                                    dir="rtl"
                                    value={draftShort.q.textUr}
                                    onChange={(e) =>
                                      setDraftShort({
                                        ...draftShort,
                                        q: {
                                          ...draftShort.q,
                                          textUr: e.target.value,
                                        },
                                      })
                                    }
                                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-exam-ur"
                                  />
                                )}
                              </div>
                            );
                          }

                          return (
                            <div
                              key={q.id}
                              className="group relative rounded px-1.5 py-1 avoid-break hover:bg-slate-50/80 transition"
                            >
                              {/* Hover Action Toolbar */}
                              <div className="no-print opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition absolute right-1 top-0.5 z-10 flex items-center gap-1 rounded-lg border border-slate-200 bg-white/95 p-0.5 shadow-sm font-sans">
                                <button
                                  type="button"
                                  onClick={() => startEditShort(sec.id, q)}
                                  title="Edit question"
                                  className="rounded p-1 text-slate-600 hover:bg-slate-100 hover:text-emerald-700"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onRegenerateQuestion("short", q.id, sec.id)
                                  }
                                  disabled={isBusy}
                                  title="Regenerate this Short Q with Gemini AI"
                                  className="rounded p-1 text-slate-600 hover:bg-slate-100 hover:text-indigo-700 disabled:opacity-50"
                                >
                                  {isBusy ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <RefreshCw className="h-3.5 w-3.5" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteShort(sec.id, q.id)}
                                  title="Delete question"
                                  className="rounded p-1 text-slate-600 hover:bg-rose-50 hover:text-rose-600"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>

                              {isBilingual ? (
                                <div className="grid grid-cols-12 gap-3 items-baseline text-[13.5px]">
                                  <div className="col-span-6 text-left">
                                    <span className="font-bold mr-1.5">
                                      ({toRoman(qIdx)})
                                    </span>
                                    <span>{q.textEn}</span>
                                    {renderSourceBadge(q.source, q.chapter)}
                                  </div>
                                  <div
                                    className="col-span-6 text-right font-exam-ur text-[13.5px]"
                                    dir="rtl"
                                  >
                                    <span className="font-bold ml-1.5">
                                      ({toRoman(qIdx)})
                                    </span>
                                    <span>{q.textUr}</span>
                                  </div>
                                </div>
                              ) : isUrduOnly ? (
                                <div className="text-[14px] text-right" dir="rtl">
                                  <span className="font-bold ml-1.5">
                                    ({toRoman(qIdx)})
                                  </span>
                                  <span>{q.textUr}</span>
                                  {renderSourceBadge(q.source, q.chapter)}
                                </div>
                              ) : (
                                <div className="text-[14px]">
                                  <span className="font-bold mr-1.5">
                                    ({toRoman(qIdx)})
                                  </span>
                                  <span>{q.textEn}</span>
                                  {renderSourceBadge(q.source, q.chapter)}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      <div className="no-print flex justify-end">
                        <button
                          type="button"
                          onClick={() => addShort(sec.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-600 hover:border-emerald-500 hover:text-emerald-700 font-sans transition"
                        >
                          <Plus className="h-3.5 w-3.5" /> Add Short Question
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* ==================== TRANSLATION SECTION (ENGLISH TO URDU) ==================== */}
          {paper.translationSection?.enabled &&
            paper.translationSection.passages.length > 0 && (
              <section className="mb-6">
                <div className="flex items-center justify-between border-y-2 border-black bg-slate-100/80 px-3 py-1.5 mb-2.5">
                  <div className="text-sm font-bold uppercase tracking-wide">
                    TRANSLATION — ENGLISH TO URDU{" "}
                    <span className="font-exam-ur font-bold ml-2 text-sm">
                      (انگریزی سے اردو ترجمہ)
                    </span>
                  </div>
                  <div className="text-xs sm:text-sm font-bold">
                    ({paper.translationSection.attemptCount} ×{" "}
                    {paper.translationSection.marksPerPassage} ={" "}
                    {paper.translationSection.attemptCount *
                      paper.translationSection.marksPerPassage}
                    )
                  </div>
                </div>

                <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 text-[13.5px] font-bold">
                  <span>
                    Q.{paper.translationSection.questionNumber}:{" "}
                    {paper.translationSection.instructionEn}
                  </span>
                  <span className="font-exam-ur text-[13px] ml-auto" dir="rtl">
                    {paper.translationSection.instructionUr}
                  </span>
                </div>

                <div className="space-y-3">
                  {paper.translationSection.passages.map((p, pIdx) => {
                    const isEditing =
                      editingId === p.id && draftTranslation?.id === p.id;
                    const isBusy = regeneratingId === p.id;
                    const letter = String.fromCharCode(97 + pIdx);

                    if (isEditing && draftTranslation) {
                      return (
                        <div
                          key={p.id}
                          className="p-3 rounded-lg border border-indigo-300 bg-indigo-50/60 space-y-2 font-sans text-xs no-print"
                          dir="ltr"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-indigo-900">
                              Editing Translation Passage ({letter})
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={saveEditTranslation}
                                className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-white font-semibold"
                              >
                                <Check className="h-3.5 w-3.5" /> Save
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingId(null);
                                  setDraftTranslation(null);
                                }}
                                className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-slate-700"
                              >
                                <X className="h-3.5 w-3.5" /> Cancel
                              </button>
                            </div>
                          </div>
                          <div>
                            <label className="block font-semibold text-slate-700 mb-0.5">
                              English Paragraph
                            </label>
                            <textarea
                              rows={3}
                              value={draftTranslation.paragraphEn}
                              onChange={(e) =>
                                setDraftTranslation({
                                  ...draftTranslation,
                                  paragraphEn: e.target.value,
                                })
                              }
                              className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                            />
                          </div>
                          <div>
                            <label className="block font-semibold text-slate-700 mb-0.5">
                              Urdu Translation (Answer Key)
                            </label>
                            <textarea
                              rows={3}
                              dir="rtl"
                              value={draftTranslation.urduTranslation}
                              onChange={(e) =>
                                setDraftTranslation({
                                  ...draftTranslation,
                                  urduTranslation: e.target.value,
                                })
                              }
                              className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-exam-ur"
                            />
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={p.id}
                        className="group relative rounded border border-slate-300/80 px-3 py-2.5 avoid-break hover:bg-slate-50/70 transition"
                        dir="ltr"
                      >
                        <div className="no-print opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition absolute right-2 top-1.5 z-10 flex items-center gap-1 rounded-lg border border-slate-200 bg-white/95 p-0.5 shadow-sm font-sans">
                          <button
                            type="button"
                            onClick={() => startEditTranslation(p)}
                            title="Edit passage"
                            className="rounded p-1 text-slate-600 hover:bg-slate-100 hover:text-emerald-700"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onRegenerateQuestion("translation", p.id)
                            }
                            disabled={isBusy}
                            title="Regenerate this paragraph with Gemini AI"
                            className="rounded p-1 text-slate-600 hover:bg-slate-100 hover:text-indigo-700 disabled:opacity-50"
                          >
                            {isBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <RefreshCw className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteTranslation(p.id)}
                            title="Delete passage"
                            className="rounded p-1 text-slate-600 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <p className="text-[14px] leading-relaxed text-justify">
                          {paper.translationSection &&
                            paper.translationSection.passages.length > 1 && (
                              <span className="font-bold mr-1.5">({letter})</span>
                            )}
                          <span>{p.paragraphEn}</span>
                          {renderSourceBadge(p.source, p.chapter)}
                        </p>
                      </div>
                    );
                  })}
                </div>

                <div className="no-print mt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={addTranslation}
                    className="inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-600 hover:border-indigo-500 hover:text-indigo-700 font-sans transition"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Translation Passage
                  </button>
                </div>
              </section>
            )}

          {/* ==================== SUBJECTIVE PART-II (LONG QUESTIONS) ==================== */}
          {paper.longSection.enabled &&
            paper.longSection.questions.length > 0 && (
              <section className="mb-4">
                <div className="flex items-center justify-between border-y-2 border-black bg-slate-100/80 px-3 py-1.5 mb-2.5">
                  <div className="text-sm font-bold uppercase tracking-wide">
                    {isUrduOnly ? (
                      <span>حصہ انشائیہ دوم — تفصیلی سوالات (Long Questions)</span>
                    ) : isBilingual ? (
                      <span>
                        SUBJECTIVE PART-II — LONG QUESTIONS{" "}
                        <span className="font-exam-ur font-bold ml-2 text-sm">
                          (حصہ انشائیہ دوم — تفصیلی سوالات)
                        </span>
                      </span>
                    ) : (
                      <span>SUBJECTIVE PART-II — LONG / DETAILED QUESTIONS</span>
                    )}
                  </div>
                  <div className="text-xs sm:text-sm font-bold">
                    ({paper.longSection.attemptCount} ×{" "}
                    {paper.longSection.marksPerQuestion} ={" "}
                    {paper.longSection.attemptCount *
                      paper.longSection.marksPerQuestion}
                    )
                  </div>
                </div>

                {/* Section Instruction */}
                <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 text-[13.5px] font-bold">
                  {!isUrduOnly && (
                    <span>Note: {paper.longSection.instructionEn}</span>
                  )}
                  {!isEnglishOnly && (
                    <span
                      className="font-exam-ur text-[13.5px] ml-auto"
                      dir="rtl"
                    >
                      نوٹ: {paper.longSection.instructionUr}
                    </span>
                  )}
                </div>

                {/* Long Questions */}
                <div className="space-y-4">
                  {paper.longSection.questions.map((q) => {
                    const isEditing = editingId === q.id && draftLong;
                    const isBusy = regeneratingId === q.id;

                    if (isEditing && draftLong) {
                      return (
                        <div
                          key={q.id}
                          className="p-3 rounded-lg border border-emerald-300 bg-emerald-50/60 space-y-2.5 font-sans text-xs no-print"
                          dir="ltr"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-emerald-900">
                              Editing Long Q.{q.questionNumber}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={saveEditLong}
                                className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-white font-semibold"
                              >
                                <Check className="h-3.5 w-3.5" /> Save
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingId(null);
                                  setDraftLong(null);
                                }}
                                className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-slate-700"
                              >
                                <X className="h-3.5 w-3.5" /> Cancel
                              </button>
                            </div>
                          </div>
                          <div className="space-y-1.5">
                            <span className="font-semibold text-slate-700">
                              {draftLong.hasSubParts ? "Part (a)" : "Question"}
                            </span>
                            {!isUrduOnly && (
                              <textarea
                                rows={2}
                                value={draftLong.partAEn}
                                onChange={(e) =>
                                  setDraftLong({
                                    ...draftLong,
                                    partAEn: e.target.value,
                                  })
                                }
                                className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                              />
                            )}
                            {!isEnglishOnly && (
                              <textarea
                                rows={2}
                                dir="rtl"
                                value={draftLong.partAUr}
                                onChange={(e) =>
                                  setDraftLong({
                                    ...draftLong,
                                    partAUr: e.target.value,
                                  })
                                }
                                className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-exam-ur"
                              />
                            )}
                          </div>
                          {draftLong.hasSubParts && (
                            <div className="space-y-1.5">
                              <span className="font-semibold text-slate-700">
                                Part (b)
                              </span>
                              {!isUrduOnly && (
                                <textarea
                                  rows={2}
                                  value={draftLong.partBEn || ""}
                                  onChange={(e) =>
                                    setDraftLong({
                                      ...draftLong,
                                      partBEn: e.target.value,
                                    })
                                  }
                                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                                />
                              )}
                              {!isEnglishOnly && (
                                <textarea
                                  rows={2}
                                  dir="rtl"
                                  value={draftLong.partBUr || ""}
                                  onChange={(e) =>
                                    setDraftLong({
                                      ...draftLong,
                                      partBUr: e.target.value,
                                    })
                                  }
                                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-exam-ur"
                                />
                              )}
                            </div>
                          )}
                        </div>
                      );
                    }

                    return (
                      <div
                        key={q.id}
                        className="group relative rounded border border-slate-200/80 p-2.5 avoid-break hover:border-slate-300 hover:bg-slate-50/50 transition"
                      >
                        {/* Hover Action Toolbar */}
                        <div className="no-print opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition absolute right-2 top-1.5 z-10 flex items-center gap-1 rounded-lg border border-slate-200 bg-white/95 p-0.5 shadow-sm font-sans">
                          <button
                            type="button"
                            onClick={() => startEditLong(q)}
                            title="Edit long question"
                            className="rounded p-1 text-slate-600 hover:bg-slate-100 hover:text-emerald-700"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRegenerateQuestion("long", q.id)}
                            disabled={isBusy}
                            title="Regenerate this Long Q with Gemini AI"
                            className="rounded p-1 text-slate-600 hover:bg-slate-100 hover:text-indigo-700 disabled:opacity-50"
                          >
                            {isBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <RefreshCw className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteLong(q.id)}
                            title="Delete long question"
                            className="rounded p-1 text-slate-600 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        {/* Part A */}
                        {isBilingual ? (
                          <div className="grid grid-cols-12 gap-3 items-baseline text-[13.5px]">
                            <div className="col-span-6 text-left">
                              <span className="font-bold mr-1.5">
                                Q.{q.questionNumber}
                                {q.hasSubParts ? " (a)" : ":"}
                              </span>
                              <span>{q.partAEn}</span>
                              <span className="font-bold text-xs ml-1.5">
                                ({q.partAMarks})
                              </span>
                              {renderSourceBadge(q.source, q.chapter)}
                            </div>
                            <div
                              className="col-span-6 text-right font-exam-ur text-[13.5px]"
                              dir="rtl"
                            >
                              <span className="font-bold ml-1.5">
                                سوال {q.questionNumber}
                                {q.hasSubParts ? " (الف)" : ":"}
                              </span>
                              <span>{q.partAUr}</span>
                              <span className="font-bold text-xs mr-1.5">
                                ({q.partAMarks})
                              </span>
                            </div>
                          </div>
                        ) : isUrduOnly ? (
                          <div className="flex items-baseline justify-between gap-2 text-[14px]">
                            <div>
                              <span className="font-bold ml-1.5">
                                سوال نمبر {q.questionNumber}
                                {q.hasSubParts ? " (الف)" : ":"}
                              </span>
                              <span>{q.partAUr}</span>
                              {renderSourceBadge(q.source, q.chapter)}
                            </div>
                            <span className="font-bold text-xs shrink-0">
                              ({q.partAMarks})
                            </span>
                          </div>
                        ) : (
                          <div className="flex items-baseline justify-between gap-2 text-[14px]">
                            <div>
                              <span className="font-bold mr-1.5">
                                Q.{q.questionNumber}
                                {q.hasSubParts ? " (a)" : ":"}
                              </span>
                              <span>{q.partAEn}</span>
                              {renderSourceBadge(q.source, q.chapter)}
                            </div>
                            <span className="font-bold text-xs shrink-0">
                              ({q.partAMarks})
                            </span>
                          </div>
                        )}

                        {/* Part B (if enabled) */}
                        {q.hasSubParts && (q.partBEn || q.partBUr) && (
                          <div className="mt-2 pt-2 border-t border-dashed border-slate-200">
                            {isBilingual ? (
                              <div className="grid grid-cols-12 gap-3 items-baseline text-[13.5px]">
                                <div className="col-span-6 text-left">
                                  <span className="font-bold mr-1.5">(b)</span>
                                  <span>{q.partBEn}</span>
                                  <span className="font-bold text-xs ml-1.5">
                                    ({q.partBMarks})
                                  </span>
                                </div>
                                <div
                                  className="col-span-6 text-right font-exam-ur text-[13.5px]"
                                  dir="rtl"
                                >
                                  <span className="font-bold ml-1.5">(ب)</span>
                                  <span>{q.partBUr}</span>
                                  <span className="font-bold text-xs mr-1.5">
                                    ({q.partBMarks})
                                  </span>
                                </div>
                              </div>
                            ) : isUrduOnly ? (
                              <div className="flex items-baseline justify-between gap-2 text-[14px]">
                                <div>
                                  <span className="font-bold ml-1.5">(ب)</span>
                                  <span>{q.partBUr}</span>
                                </div>
                                <span className="font-bold text-xs shrink-0">
                                  ({q.partBMarks})
                                </span>
                              </div>
                            ) : (
                              <div className="flex items-baseline justify-between gap-2 text-[14px]">
                                <div>
                                  <span className="font-bold mr-1.5">(b)</span>
                                  <span>{q.partBEn}</span>
                                </div>
                                <span className="font-bold text-xs shrink-0">
                                  ({q.partBMarks})
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="no-print mt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={addLong}
                    className="inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-600 hover:border-emerald-500 hover:text-emerald-700 font-sans transition"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Long Question
                  </button>
                </div>
              </section>
            )}

          {/* ==================== BOOK B — GRAMMAR & COMPOSITION (ENGLISH B / URDU B) ==================== */}
          {paper.bookBSections && paper.bookBSections.length > 0 && (
            <section className="mb-6">
              <div className="compact-sec-bar flex items-center justify-between border-y-2 border-black bg-slate-100/80 px-3 py-1.5 mb-3">
                <div className="text-sm font-bold uppercase tracking-wide">
                  {isUrduOnly ? (
                    <span>حصہ گرامر و انشاء — اردو ب (Book B)</span>
                  ) : isBilingual ? (
                    <span>
                      BOOK B — GRAMMAR &amp; COMPOSITION{" "}
                      <span className="font-exam-ur font-bold ml-2 text-sm">
                        (حصہ گرامر و انشاء)
                      </span>
                    </span>
                  ) : (
                    <span>BOOK B — GRAMMAR &amp; COMPOSITION</span>
                  )}
                </div>
                <div className="text-xs sm:text-sm font-bold">
                  {isUrduOnly
                    ? `کل نمبر: ${paper.bookBSections.reduce((s, b) => s + b.marks, 0)}`
                    : `Marks: ${paper.bookBSections.reduce((s, b) => s + b.marks, 0)}`}
                </div>
              </div>

              <div className="space-y-4">
                {paper.bookBSections.map((sec) => {
                  const isEditing =
                    editingId === sec.id && draftBookB?.id === sec.id;
                  const isBusy = regeneratingId === sec.id;

                  if (isEditing && draftBookB) {
                    return (
                      <div
                        key={sec.id}
                        className="p-3 rounded-lg border border-indigo-300 bg-indigo-50/60 space-y-2.5 font-sans text-xs no-print"
                        dir="ltr"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-indigo-900">
                            Editing Q.{sec.questionNumber} — {sec.topic}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={saveEditBookB}
                              className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-white font-semibold"
                            >
                              <Check className="h-3.5 w-3.5" /> Save
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(null);
                                setDraftBookB(null);
                              }}
                              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-slate-700"
                            >
                              <X className="h-3.5 w-3.5" /> Cancel
                            </button>
                          </div>
                        </div>

                        {!isUrduOnly && (
                          <div>
                            <label className="block font-semibold text-slate-700 mb-0.5">
                              Instruction (English)
                            </label>
                            <input
                              type="text"
                              value={draftBookB.instructionEn}
                              onChange={(e) =>
                                setDraftBookB({
                                  ...draftBookB,
                                  instructionEn: e.target.value,
                                })
                              }
                              className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                            />
                          </div>
                        )}
                        {!isEnglishOnly && (
                          <div>
                            <label className="block font-semibold text-slate-700 mb-0.5">
                              Instruction (Urdu)
                            </label>
                            <input
                              type="text"
                              dir="rtl"
                              value={draftBookB.instructionUr}
                              onChange={(e) =>
                                setDraftBookB({
                                  ...draftBookB,
                                  instructionUr: e.target.value,
                                })
                              }
                              className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-exam-ur"
                            />
                          </div>
                        )}

                        {draftBookB.passageText !== undefined &&
                          (draftBookB.passageText.length > 0 ||
                            /comprehension|تفہیم/i.test(draftBookB.topic)) && (
                            <div>
                              <label className="block font-semibold text-slate-700 mb-0.5">
                                Comprehension Passage
                              </label>
                              <textarea
                                rows={4}
                                dir={isUrduOnly ? "rtl" : "ltr"}
                                value={draftBookB.passageText}
                                onChange={(e) =>
                                  setDraftBookB({
                                    ...draftBookB,
                                    passageText: e.target.value,
                                  })
                                }
                                className={`w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 ${isUrduOnly ? "font-exam-ur" : ""}`}
                              />
                            </div>
                          )}

                        <div className="space-y-1.5">
                          <span className="font-semibold text-slate-700">
                            Items / Questions
                          </span>
                          {draftBookB.items.map((it, idx) => {
                            const isEditUrduToEng =
                              /translation.*urdu.*english|urdu.*into.*english/i.test(
                                draftBookB.topic
                              );
                            return (
                              <div
                                key={it.id}
                                className="rounded border border-slate-200 bg-white p-2 space-y-1"
                              >
                                {!isUrduOnly && !isEditUrduToEng && (
                                  <input
                                    type="text"
                                    value={it.textEn}
                                    onChange={(e) => {
                                      const next = draftBookB.items.map(
                                        (x, i) =>
                                          i === idx
                                            ? { ...x, textEn: e.target.value }
                                            : x
                                      );
                                      setDraftBookB({
                                        ...draftBookB,
                                        items: next,
                                      });
                                    }}
                                    className="w-full rounded border border-slate-200 px-2 py-1"
                                  />
                                )}
                                {(!isEnglishOnly || isEditUrduToEng) && (
                                  <input
                                    type="text"
                                    dir="rtl"
                                    value={it.textUr}
                                    onChange={(e) => {
                                      const next = draftBookB.items.map(
                                        (x, i) =>
                                          i === idx
                                            ? { ...x, textUr: e.target.value }
                                            : x
                                      );
                                      setDraftBookB({
                                        ...draftBookB,
                                        items: next,
                                      });
                                    }}
                                    placeholder="اردو جملہ / پیراگراف"
                                    className="w-full rounded border border-slate-200 px-2 py-1 font-exam-ur"
                                  />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={sec.id}
                      className="group relative rounded border border-slate-200/90 p-3 avoid-break hover:border-slate-300 hover:bg-slate-50/50 transition"
                    >
                      {/* Hover Action Toolbar */}
                      <div className="no-print opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition absolute right-2 top-1.5 z-10 flex items-center gap-1 rounded-lg border border-slate-200 bg-white/95 p-0.5 shadow-sm font-sans">
                        <button
                          type="button"
                          onClick={() => startEditBookB(sec)}
                          title="Edit Book B section"
                          className="rounded p-1 text-slate-600 hover:bg-slate-100 hover:text-emerald-700"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onRegenerateQuestion("bookB", sec.id)
                          }
                          disabled={isBusy}
                          title="Regenerate this Book B section with Gemini AI"
                          className="rounded p-1 text-slate-600 hover:bg-slate-100 hover:text-indigo-700 disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <RefreshCw className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteBookB(sec.id)}
                          title="Remove Book B section"
                          className="rounded p-1 text-slate-600 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {/* Section Header */}
                      <div className="flex items-baseline justify-between gap-2 border-b border-dashed border-slate-300 pb-1.5 mb-2">
                        <div className="text-[14px] font-bold">
                          {isUrduOnly ? (
                            <span>
                              سوال نمبر {sec.questionNumber}:{" "}
                              {sec.instructionUr || sec.topic}
                            </span>
                          ) : (
                            <span>
                              Q.{sec.questionNumber}:{" "}
                              {sec.instructionEn || sec.topic}
                            </span>
                          )}
                        </div>
                        <span className="text-xs font-bold shrink-0">
                          ({sec.marks})
                        </span>
                      </div>

                      {/* Optional Comprehension Passage */}
                      {sec.passageText && (
                        <div
                          className={`mb-2.5 rounded border border-slate-300 bg-slate-50/60 px-3 py-2 text-[13.5px] leading-relaxed ${isUrduOnly
                            ? "font-exam-ur text-right"
                            : "text-justify"
                            }`}
                          dir={isUrduOnly ? "rtl" : "ltr"}
                        >
                          {sec.passageText}
                        </div>
                      )}

                      {/* Items */}
                      {(() => {
                        const isUrduToEnglish =
                          /translation.*urdu.*english|urdu.*into.*english/i.test(
                            sec.topic
                          );
                        const renderRtlUrdu = isUrduOnly || isUrduToEnglish;
                        return (
                          <div
                            className={
                              renderRtlUrdu
                                ? "space-y-1.5 text-[14px] font-exam-ur text-right"
                                : "space-y-1.5 text-[14px]"
                            }
                            dir={renderRtlUrdu ? "rtl" : "ltr"}
                          >
                            {sec.items.map((it, idx) => {
                              const content = renderRtlUrdu
                                ? it.textUr || it.textEn
                                : it.textEn || it.textUr;
                              return (
                                <div key={it.id} className="leading-relaxed">
                                  {sec.items.length > 1 && (
                                    <span
                                      className={`font-bold ${renderRtlUrdu ? "ml-1.5" : "mr-1.5"}`}
                                    >
                                      ({toRoman(idx)})
                                    </span>
                                  )}
                                  <span>{content}</span>
                                </div>
                              );
                            })}
                          </div>
                        );
                      })()}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Optional Custom Academy Footer Tagline */}
          {config.customFooterNote?.trim() && (
            <div className="mt-6 pt-2 border-t border-slate-400 text-center text-[11px] font-semibold text-slate-700">
              {config.customFooterNote}
            </div>
          )}
        </div>
      )}

      {/* ==================== ANSWER KEY & MARKING SCHEME SHEET (separate tab & PDF) ==================== */}
      {showAnswerKey && (
        <div
          ref={answerKeyRef}
          className={`exam-paper-sheet mx-auto w-full max-w-[210mm] bg-white text-black shadow-xl ring-1 ring-slate-200 px-4 py-5 sm:px-10 sm:py-9 ${isUrduOnly ? "font-exam-ur" : "font-exam-en"
            } ${compactMode ? "exam-compact" : ""}`}
          dir={isUrduOnly ? "rtl" : "ltr"}
        >
          <div className="border-2 border-black p-3 mb-5 text-center">
            <h2 className="text-lg font-bold uppercase tracking-wide">
              {isUrduOnly
                ? "جوابی کلید اور مارکنگ سکیم (Answer Key)"
                : "ANSWER KEY & MARKING SCHEME"}
            </h2>
            <p className="text-xs text-slate-700 mt-0.5">
              {config.institutionName} • {config.board} • {config.className} •{" "}
              {config.subject} ({paper.totalMarks} Marks)
            </p>
          </div>

          {/* MCQ Answer Grid */}
          {paper.mcqs.length > 0 && (
            <div className="mb-6">
              <h3 className="text-sm font-bold border-b border-black pb-1 mb-2.5">
                {isUrduOnly ? "1۔ معروضی سوالات کے جوابات" : "1. Objective (MCQs) Key"}
              </h3>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-xs font-sans">
                {paper.mcqs.map((q, idx) => (
                  <div
                    key={q.id}
                    className="flex items-center justify-between rounded border border-slate-300 px-2.5 py-1.5"
                  >
                    <span className="font-semibold text-slate-600">
                      Q.{idx + 1}
                    </span>
                    <span className="font-bold text-emerald-800">
                      ({OPTION_LETTERS[q.correctIndex] || "A"})
                    </span>
                  </div>
                ))}
              </div>
              {paper.mcqs.some((m) => m.explanationEn || m.explanationUr) && (
                <div className="mt-3 space-y-1 text-xs text-slate-800">
                  {paper.mcqs.map((q, idx) => {
                    const exp = isUrduOnly
                      ? q.explanationUr || q.explanationEn
                      : q.explanationEn || q.explanationUr;
                    if (!exp) return null;
                    return (
                      <p key={q.id}>
                        <span className="font-bold">{idx + 1}. </span>
                        {exp}
                      </p>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Short Questions Key */}
          {paper.shortSections.length > 0 && (
            <div className="mb-6 space-y-4">
              <h3 className="text-sm font-bold border-b border-black pb-1">
                {isUrduOnly
                  ? "2۔ مختصر سوالات کی مارکنگ گائیڈ"
                  : "2. Short Questions Marking Guide"}
              </h3>
              {paper.shortSections.map((sec) => (
                <div key={sec.id} className="space-y-1.5">
                  <p className="text-xs font-bold uppercase text-slate-700">
                    Q.{sec.questionNumber}
                  </p>
                  {sec.questions.map((q, qIdx) => {
                    const ans = isUrduOnly
                      ? q.answerKeyUr || q.answerKeyEn
                      : q.answerKeyEn || q.answerKeyUr;
                    return (
                      <div
                        key={q.id}
                        className="text-xs leading-relaxed border-b border-dotted border-slate-200 pb-1"
                      >
                        <span className="font-bold">({toRoman(qIdx)}) </span>
                        <span>
                          {ans ||
                            (isUrduOnly
                              ? "معیاری نصابی جواب۔"
                              : "Refer to PCTB textbook key points.")}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}

          {/* Translation (English to Urdu) Key */}
          {paper.translationSection?.enabled &&
            paper.translationSection.passages.length > 0 && (
              <div className="mb-6 space-y-2.5">
                <h3 className="text-sm font-bold border-b border-black pb-1">
                  Translation (English to Urdu) — Key{" "}
                  <span className="font-exam-ur ml-1">(اردو ترجمہ)</span>
                </h3>
                {paper.translationSection.passages.map((p, idx) => (
                  <div
                    key={p.id}
                    className="border-b border-dotted border-slate-200 pb-2"
                  >
                    <p
                      className="font-exam-ur text-[13.5px] text-right leading-loose"
                      dir="rtl"
                    >
                      <span className="font-bold ml-1.5">
                        ({String.fromCharCode(97 + idx)})
                      </span>
                      {p.urduTranslation}
                    </p>
                  </div>
                ))}
              </div>
            )}

          {/* Long Questions Key */}
          {paper.longSection.enabled &&
            paper.longSection.questions.length > 0 && (
              <div className="space-y-2.5">
                <h3 className="text-sm font-bold border-b border-black pb-1">
                  {isUrduOnly
                    ? "3۔ تفصیلی سوالات کے اہم نکات"
                    : "3. Long Questions Key Points"}
                </h3>
                {paper.longSection.questions.map((q) => {
                  const ans = isUrduOnly
                    ? q.answerKeyUr || q.answerKeyEn
                    : q.answerKeyEn || q.answerKeyUr;
                  return (
                    <div
                      key={q.id}
                      className="text-xs leading-relaxed border-b border-dotted border-slate-200 pb-1.5"
                    >
                      <span className="font-bold">Q.{q.questionNumber}: </span>
                      <span>
                        {ans ||
                          (isUrduOnly
                            ? "تفصیلی نصابی جواب اور عددی حل۔"
                            : "Full derivation / explanation + stepwise numerical solution.")}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          {/* Book B — Grammar & Composition Answer Key */}
          {paper.bookBSections && paper.bookBSections.length > 0 && (
            <div className="mt-6 space-y-3">
              <h3 className="text-sm font-bold border-b border-black pb-1">
                {isUrduOnly
                  ? "حصہ گرامر و انشاء (اردو ب) — جوابی کلید"
                  : "Book B — Grammar & Composition Key"}
              </h3>
              {paper.bookBSections.map((sec) => (
                <div key={sec.id} className="space-y-1">
                  <p className="text-xs font-bold text-slate-800">
                    Q.{sec.questionNumber}: {sec.topic} ({sec.marks} Marks)
                  </p>
                  {sec.items.map((it, idx) => {
                    const ans = isUrduOnly
                      ? it.answerKeyUr || it.answerKeyEn
                      : it.answerKeyEn || it.answerKeyUr;
                    return (
                      <div
                        key={it.id}
                        className="text-xs leading-relaxed border-b border-dotted border-slate-200 pb-1"
                      >
                        {sec.items.length > 1 && (
                          <span className="font-bold">({toRoman(idx)}) </span>
                        )}
                        <span>
                          {ans ||
                            (isUrduOnly
                              ? "معیاری نصابی گرامر / انشاء کے مطابق جانچ کریں۔"
                              : "Evaluate as per BISE Lahore marking rubric.")}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

