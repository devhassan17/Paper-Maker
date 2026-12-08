"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Building2,
  Calculator,
  Check,
  ChevronDown,
  ChevronUp,
  FileText,
  ImagePlus,
  Languages,
  Loader2,
  Lock,
  Plus,
  Sliders,
  Sparkles,
  Trash2,
  Zap,
} from "lucide-react";
import { BOARDS, CURRICULUM, getDefaultBookBConfig } from "@/data/curriculum";
import { getBookBAlpDetails, getBookBSubTopics } from "@/data/bookBSyllabus";
import {
  calculatePaperMarks,
  DifficultyLevel,
  Medium,
  PaperConfig,
  QuestionSource,
} from "@/types/paper";

let shortSectionSeq = 0;

interface ConfigSidebarProps {
  config: PaperConfig;
  onChange: (next: PaperConfig) => void;
  onGenerate: () => void;
  isGenerating: boolean;
  hasCustomDesign?: boolean;
}

export function ConfigSidebar({
  config,
  onChange,
  onGenerate,
  isGenerating,
  hasCustomDesign = false,
}: ConfigSidebarProps) {
  const [openSection, setOpenSection] = useState<
    "syllabus" | "marks" | "header"
  >("syllabus");
  const [customClassMode, setCustomClassMode] = useState(false);
  const [customSubjectMode, setCustomSubjectMode] = useState(false);
  const [expandedBookBTopic, setExpandedBookBTopic] = useState<string | null>(
    null
  );

  const selectedClassObj = useMemo(
    () =>
      CURRICULUM.find((c) => c.label === config.className) || CURRICULUM[0],
    [config.className]
  );

  const selectedSubjectObj = useMemo(
    () =>
      selectedClassObj.subjects.find((s) => s.name === config.subject) || null,
    [selectedClassObj, config.subject]
  );

  const marks = useMemo(() => calculatePaperMarks(config), [config]);

  const handleClassChange = (newClassLabel: string) => {
    if (newClassLabel === "__custom__") {
      setCustomClassMode(true);
      onChange({
        ...config,
        className: "",
        selectedChapters: [],
        includeBookB: false,
        selectedBookBTopics: [],
        bookBItems: [],
      });
      return;
    }
    setCustomClassMode(false);
    const cls = CURRICULUM.find((c) => c.label === newClassLabel);
    if (!cls) return;
    const matchingSubject =
      cls.subjects.find((s) => s.name === config.subject) || cls.subjects[0];
    setCustomSubjectMode(false);
    onChange({
      ...config,
      className: cls.label,
      subject: matchingSubject.name,
      selectedChapters: matchingSubject.chapters.slice(0, 2),
      includeBookB: false,
      selectedBookBTopics: [],
      bookBItems: [],
      medium: matchingSubject.defaultMedium || config.medium,
    });
  };

  const handleSubjectChange = (newSubject: string) => {
    if (newSubject === "__custom__") {
      setCustomSubjectMode(true);
      onChange({
        ...config,
        subject: "",
        selectedChapters: [],
        includeBookB: false,
        selectedBookBTopics: [],
        bookBItems: [],
      });
      return;
    }
    setCustomSubjectMode(false);
    const subj = selectedClassObj.subjects.find((s) => s.name === newSubject);
    onChange({
      ...config,
      subject: newSubject,
      selectedChapters: subj ? subj.chapters.slice(0, 2) : [],
      includeBookB: false,
      selectedBookBTopics: [],
      bookBItems: [],
      medium: subj?.defaultMedium || config.medium,
    });
  };

  const isEnglishOrUrdu = /english|urdu/i.test(config.subject);
  const isUrduSubject = /urdu/i.test(config.subject);
  const bookBLabel =
    selectedSubjectObj?.bookBLabel ||
    (isUrduSubject
      ? "Urdu B (اردو قواعد و انشاء — BISE Lahore)"
      : "English B (BISE Lahore Grammar & Composition)");
  const availableBookBTopics =
    selectedSubjectObj?.bookBTopics ||
    (isUrduSubject
      ? [
        "خطوط نویسی (Letters)",
        "درخواست نویسی (Applications)",
        "مضمون نویسی (Essays)",
        "کہانی نویسی (Stories)",
        "مکالمہ نویسی (Dialogues)",
        "عبارت کی تفہیم (Comprehension)",
        "واحد جمع، مذکر مؤنث، متضاد اور محاورات",
      ]
      : [
        "Letters & Applications",
        "Essays / Paragraphs",
        "Stories & Dialogues",
        "Comprehension Passages",
        "Active/Passive Voice & Direct/Indirect",
        "Tenses, Correct Form of Verb & Pair of Words",
        "Translation (Urdu into English)",
      ]);

  const bookBItems = config.bookBItems ?? [];

  const toggleBookBTopic = (topic: string) => {
    const exists = bookBItems.some((item) => item.topic === topic);
    const nextItems = exists
      ? bookBItems.filter((item) => item.topic !== topic)
      : [...bookBItems, getDefaultBookBConfig(topic)];
    onChange({
      ...config,
      bookBItems: nextItems,
      selectedBookBTopics: nextItems.map((i) => i.topic),
    });
  };

  const updateBookBItem = (
    topic: string,
    field: "count" | "marks",
    value: number
  ) => {
    const safeVal = Math.max(1, value || 1);
    const nextItems = bookBItems.map((item) =>
      item.topic === topic ? { ...item, [field]: safeVal } : item
    );
    onChange({
      ...config,
      bookBItems: nextItems,
      selectedBookBTopics: nextItems.map((i) => i.topic),
    });
  };

  const toggleBookBSubTopic = (topic: string, subTopic: string) => {
    const nextItems = bookBItems.map((item) => {
      if (item.topic !== topic) return item;
      const current = item.selectedSubTopics ?? [];
      const exists = current.includes(subTopic);
      const nextSubs = exists
        ? current.filter((s) => s !== subTopic)
        : [...current, subTopic];
      return { ...item, selectedSubTopics: nextSubs };
    });
    onChange({ ...config, bookBItems: nextItems });
  };

  const setBookBSubTopics = (topic: string, subTopics: string[]) => {
    const nextItems = bookBItems.map((item) =>
      item.topic === topic ? { ...item, selectedSubTopics: subTopics } : item
    );
    onChange({ ...config, bookBItems: nextItems });
  };

  const getBookBCountLabel = (topic: string) => {
    const t = topic.toLowerCase();
    if (/comprehension|تفہیم/.test(t)) return "Qs";
    if (/essay|مضمون/.test(t)) return "Topics";
    if (/voice|narration|direct|indirect|tense|verb|translation|جملوں/.test(t))
      return "Sentences";
    if (/pair|idiom|واحد|مذکر|متضاد|محاورات/.test(t)) return "Items";
    return "Count";
  };

  const toggleChapter = (chapter: string) => {
    const exists = config.selectedChapters.includes(chapter);
    const next = exists
      ? config.selectedChapters.filter((c) => c !== chapter)
      : [...config.selectedChapters, chapter];
    onChange({ ...config, selectedChapters: next });
  };

  const addShortSection = () => {
    shortSectionSeq += 1;
    onChange({
      ...config,
      shortSections: [
        ...config.shortSections,
        {
          id: `short-block-${shortSectionSeq}`,
          totalQuestions: 8,
          attemptQuestions: 5,
          marksPerQuestion: 2,
        },
      ],
    });
  };

  const removeShortSection = (id: string) => {
    onChange({
      ...config,
      shortSections: config.shortSections.filter((s) => s.id !== id),
    });
  };

  const updateShortSection = (
    id: string,
    field: "totalQuestions" | "attemptQuestions" | "marksPerQuestion",
    value: number
  ) => {
    const safeVal = Math.max(1, value || 1);
    onChange({
      ...config,
      shortSections: config.shortSections.map((s) => {
        if (s.id !== id) return s;
        const updated = { ...s, [field]: safeVal };
        if (updated.attemptQuestions > updated.totalQuestions) {
          updated.attemptQuestions = updated.totalQuestions;
        }
        return updated;
      }),
    });
  };

  const applyEasyTemplate = (
    kind: "chapter30" | "half50" | "board60" | "mcq20"
  ) => {
    const activeChapters =
      selectedSubjectObj?.chapters.filter(
        (ch) =>
          !(
            config.smartSyllabus &&
            selectedSubjectObj.alpExcludedChapters?.includes(ch)
          )
      ) ?? config.selectedChapters;

    if (kind === "chapter30") {
      onChange({
        ...config,
        testTitle: "Chapter Test",
        timeAllowed: "45 Minutes",
        selectedChapters: activeChapters.slice(0, 1),
        mcq: { enabled: true, count: 6, marksPerQuestion: 1 },
        shortSections: [
          {
            id: "short-tpl-1",
            totalQuestions: 8,
            attemptQuestions: 7,
            marksPerQuestion: 2,
          },
        ],
        long: {
          enabled: true,
          totalQuestions: 2,
          attemptQuestions: 1,
          marksPerQuestion: 10,
          hasSubParts: true,
          partAMarks: 5,
          partBMarks: 5,
        },
      });
    } else if (kind === "half50") {
      const halfCount = Math.max(1, Math.ceil(activeChapters.length / 2));
      onChange({
        ...config,
        testTitle: "Half-Book Exam",
        timeAllowed: "1 Hour 30 Minutes",
        selectedChapters: activeChapters.slice(0, halfCount),
        mcq: { enabled: true, count: 10, marksPerQuestion: 1 },
        shortSections: [
          {
            id: "short-tpl-1",
            totalQuestions: 8,
            attemptQuestions: 6,
            marksPerQuestion: 2,
          },
          {
            id: "short-tpl-2",
            totalQuestions: 8,
            attemptQuestions: 5,
            marksPerQuestion: 2,
          },
        ],
        long: {
          enabled: true,
          totalQuestions: 3,
          attemptQuestions: 2,
          marksPerQuestion: 9,
          hasSubParts: true,
          partAMarks: 4,
          partBMarks: 5,
        },
      });
    } else if (kind === "board60") {
      onChange({
        ...config,
        testTitle: "Annual Board Pattern Exam",
        timeAllowed: "2 Hours",
        selectedChapters: activeChapters,
        mcq: { enabled: true, count: 12, marksPerQuestion: 1 },
        shortSections: [
          {
            id: "short-tpl-1",
            totalQuestions: 8,
            attemptQuestions: 5,
            marksPerQuestion: 2,
          },
          {
            id: "short-tpl-2",
            totalQuestions: 8,
            attemptQuestions: 5,
            marksPerQuestion: 2,
          },
          {
            id: "short-tpl-3",
            totalQuestions: 8,
            attemptQuestions: 5,
            marksPerQuestion: 2,
          },
        ],
        long: {
          enabled: true,
          totalQuestions: 3,
          attemptQuestions: 2,
          marksPerQuestion: 9,
          hasSubParts: true,
          partAMarks: 4,
          partBMarks: 5,
        },
      });
    } else {
      onChange({
        ...config,
        testTitle: "MCQs Objective Quiz",
        timeAllowed: "25 Minutes",
        mcq: { enabled: true, count: 20, marksPerQuestion: 1 },
        shortSections: [],
        long: { ...config.long, enabled: false },
      });
    }
  };

  return (
    <aside className="flex flex-col h-full min-h-0 bg-white border-r border-slate-200 no-print">
      {/* Live Marks Summary Banner */}
      <div className="shrink-0 border-b border-slate-200 bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-900 px-4 py-3.5 text-white">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calculator className="h-4 w-4 text-emerald-300" />
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-200">
              Total Paper Marks
            </span>
          </div>
          <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-medium text-emerald-100">
            {config.timeAllowed}
          </span>
        </div>
        <div className="mt-1.5 flex items-baseline justify-between">
          <div className="text-3xl font-bold tracking-tight">
            {marks.totalMarks}{" "}
            <span className="text-sm font-medium text-emerald-200">Marks</span>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-1.5 text-[11px] text-emerald-100/90">
            <span>MCQs: {marks.objectiveMarks}</span>
            <span>•</span>
            <span>Short: {marks.shortMarks}</span>
            {marks.translationMarks > 0 && (
              <>
                <span>•</span>
                <span>Trans: {marks.translationMarks}</span>
              </>
            )}
            <span>•</span>
            <span>Long: {marks.longMarks}</span>
            {marks.bookBMarks > 0 && (
              <>
                <span>•</span>
                <span>Book B: {marks.bookBMarks}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* 1-Click Easy Paper Templates Bar */}
      <div className="shrink-0 border-b border-slate-200 bg-slate-50 px-3.5 py-2">
        <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
          <Zap className="h-3 w-3 text-emerald-600" />
          1-Click Easy Templates
        </div>
        <div className="grid grid-cols-4 gap-1">
          <button
            type="button"
            onClick={() => applyEasyTemplate("chapter30")}
            className="rounded-lg border border-slate-200 bg-white px-1.5 py-1 text-[10px] font-bold text-slate-700 hover:border-emerald-400 hover:text-emerald-800 transition"
          >
            Ch. 30M
          </button>
          <button
            type="button"
            onClick={() => applyEasyTemplate("half50")}
            className="rounded-lg border border-slate-200 bg-white px-1.5 py-1 text-[10px] font-bold text-slate-700 hover:border-emerald-400 hover:text-emerald-800 transition"
          >
            Half 50M
          </button>
          <button
            type="button"
            onClick={() => applyEasyTemplate("board60")}
            className="rounded-lg border border-slate-200 bg-white px-1.5 py-1 text-[10px] font-bold text-slate-700 hover:border-emerald-400 hover:text-emerald-800 transition"
          >
            Board 60M
          </button>
          <button
            type="button"
            onClick={() => applyEasyTemplate("mcq20")}
            className="rounded-lg border border-slate-200 bg-white px-1.5 py-1 text-[10px] font-bold text-slate-700 hover:border-emerald-400 hover:text-emerald-800 transition"
          >
            MCQs 20M
          </button>
        </div>
      </div>

      {/* Scrollable Builder Controls */}
      <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-200">
        {/* SECTION 1: SYLLABUS & MEDIUM */}
        <div>
          <button
            type="button"
            onClick={() =>
              setOpenSection(openSection === "syllabus" ? "marks" : "syllabus")
            }
            className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-slate-50 transition"
          >
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-emerald-600" />
              <span className="text-sm font-semibold text-slate-800">
                1. Board, Class, Chapters & Medium
              </span>
            </div>
            {openSection === "syllabus" ? (
              <ChevronUp className="h-4 w-4 text-slate-400" />
            ) : (
              <ChevronDown className="h-4 w-4 text-slate-400" />
            )}
          </button>

          {openSection === "syllabus" && (
            <div className="px-4 pb-5 pt-1 space-y-4">
              {/* Board */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Education Board
                </label>
                <select
                  value={config.board}
                  onChange={(e) =>
                    onChange({ ...config, board: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                >
                  {BOARDS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>

              {/* Class & Subject */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Class
                  </label>
                  {!customClassMode ? (
                    <select
                      value={config.className}
                      onChange={(e) => handleClassChange(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                    >
                      {CURRICULUM.map((c) => (
                        <option key={c.id} value={c.label}>
                          {c.label}
                        </option>
                      ))}
                      <option value="__custom__">+ Custom Class...</option>
                    </select>
                  ) : (
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={config.className}
                        onChange={(e) =>
                          onChange({ ...config, className: e.target.value })
                        }
                        placeholder="e.g. 5th Class / O-Level"
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleClassChange(CURRICULUM[0].label)}
                        className="shrink-0 rounded-lg border border-slate-200 px-2 text-xs text-slate-600 hover:bg-slate-100"
                      >
                        List
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Subject
                  </label>
                  {!customSubjectMode && !customClassMode ? (
                    <select
                      value={config.subject}
                      onChange={(e) => handleSubjectChange(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                    >
                      {selectedClassObj.subjects.map((s) => (
                        <option key={s.name} value={s.name}>
                          {s.name} ({s.urduName})
                        </option>
                      ))}
                      <option value="__custom__">+ Custom Subject...</option>
                    </select>
                  ) : (
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={config.subject}
                        onChange={(e) =>
                          onChange({ ...config, subject: e.target.value })
                        }
                        placeholder="e.g. Economics / Civics"
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                      />
                      {!customClassMode && (
                        <button
                          type="button"
                          onClick={() =>
                            handleSubjectChange(
                              selectedClassObj.subjects[0].name
                            )
                          }
                          className="shrink-0 rounded-lg border border-slate-200 px-2 text-xs text-slate-600 hover:bg-slate-100"
                        >
                          List
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Smart Syllabus (Punjab Govt / PECTAA ALP) Toggle */}
              <div
                className={`rounded-xl border p-3 transition ${config.smartSyllabus
                  ? "border-emerald-300 bg-emerald-50/70"
                  : "border-slate-200 bg-slate-50/60"
                  }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.smartSyllabus}
                      onChange={(e) => {
                        const enabled = e.target.checked;
                        const excluded =
                          selectedSubjectObj?.alpExcludedChapters ?? [];
                        const nextBookBItems = enabled
                          ? (config.bookBItems ?? []).map((item) => {
                              const alp = getBookBAlpDetails(
                                item.topic,
                                config.className
                              );
                              if (
                                !item.selectedSubTopics?.length ||
                                alp.excludedSubTopics.length === 0
                              ) {
                                return item;
                              }
                              return {
                                ...item,
                                selectedSubTopics:
                                  item.selectedSubTopics.filter(
                                    (s) => !alp.excludedSubTopics.includes(s)
                                  ),
                              };
                            })
                          : config.bookBItems;
                        onChange({
                          ...config,
                          smartSyllabus: enabled,
                          bookBItems: nextBookBItems,
                          selectedChapters: enabled
                            ? config.selectedChapters.filter(
                                (c) => !excluded.includes(c)
                              )
                            : config.selectedChapters,
                        });
                      }}
                      className="mt-0.5 h-4 w-4 rounded accent-emerald-600"
                    />
                    <div>
                      <span className="block text-xs font-bold text-slate-900">
                        Punjab Govt Smart Syllabus (ALP / PECTAA)
                      </span>
                      <span className="block text-[11px] leading-snug text-slate-600 mt-0.5">
                        {selectedSubjectObj?.alpNotes
                          ? selectedSubjectObj.alpNotes
                          : "Tells Gemini on every paper to include only Smart Syllabus (ALP) topics & SLOs and skip omitted portions."}
                      </span>
                    </div>
                  </label>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${config.smartSyllabus
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-200 text-slate-600"
                      }`}
                  >
                    {config.smartSyllabus ? "ON" : "OFF"}
                  </span>
                </div>

                {config.smartSyllabus && (
                  <div className="mt-2.5 pt-2 border-t border-emerald-200/70">
                    <label className="block text-[11px] font-semibold text-emerald-950 mb-1">
                      Specific Excluded / Omitted Topics (Optional)
                    </label>
                    <input
                      type="text"
                      value={config.excludedTopics}
                      onChange={(e) =>
                        onChange({ ...config, excludedTopics: e.target.value })
                      }
                      placeholder="e.g. Skip Ex 1.4, omit Screw Gauge, no Q.5–Q.7"
                      className="w-full rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {/* Medium Selector */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 mb-1.5">
                  <Languages className="h-3.5 w-3.5 text-emerald-600" />
                  Paper Medium
                </label>
                <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1">
                  {(
                    [
                      { id: "english", label: "English" },
                      { id: "urdu", label: "اردو میڈیم" },
                      { id: "bilingual", label: "Bilingual" },
                    ] as Array<{ id: Medium; label: string }>
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onChange({ ...config, medium: m.id })}
                      className={`rounded-lg py-1.5 text-xs font-semibold transition ${config.medium === m.id
                        ? "bg-emerald-600 text-white shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                        }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Question Source: Exercise vs In-Chapter */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Question Source (Exercise vs In-Chapter)
                </label>
                <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1">
                  {(
                    [
                      { id: "exercise", label: "Exercise" },
                      { id: "in-chapter", label: "In-Chapter" },
                      { id: "both", label: "Both Mix" },
                    ] as Array<{ id: QuestionSource; label: string }>
                  ).map((src) => (
                    <button
                      key={src.id}
                      type="button"
                      onClick={() =>
                        onChange({ ...config, questionSource: src.id })
                      }
                      className={`rounded-lg py-1.5 text-xs font-semibold transition ${config.questionSource === src.id
                        ? "bg-slate-900 text-white shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                        }`}
                    >
                      {src.label}
                    </button>
                  ))}
                </div>

                {config.questionSource === "both" && (
                  <div className="mt-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                    <div className="flex items-center justify-between text-[11px] font-medium text-slate-600 mb-1">
                      <span>Exercise: {config.exercisePercentage}%</span>
                      <span>
                        In-Chapter: {100 - config.exercisePercentage}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={90}
                      step={10}
                      value={config.exercisePercentage}
                      onChange={(e) =>
                        onChange({
                          ...config,
                          exercisePercentage: Number(e.target.value),
                        })
                      }
                      className="w-full accent-emerald-600"
                    />
                  </div>
                )}
              </div>

              {/* Difficulty */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Difficulty / Exam Style
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: "easy", label: "Easy" },
                      { id: "standard", label: "Board Pattern" },
                      { id: "slo-conceptual", label: "SLO Conceptual" },
                    ] as Array<{ id: DifficultyLevel; label: string }>
                  ).map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => onChange({ ...config, difficulty: d.id })}
                      className={`rounded-lg border px-2 py-1.5 text-xs font-medium transition ${config.difficulty === d.id
                        ? "border-emerald-600 bg-emerald-50 text-emerald-800 font-semibold"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Chapters Multi-select */}
              {selectedSubjectObj && !customClassMode && !customSubjectMode && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-600">
                      Select Chapters ({config.selectedChapters.length}/
                      {selectedSubjectObj.chapters.length})
                    </label>
                    <div className="flex items-center gap-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() => {
                          const excluded = config.smartSyllabus
                            ? selectedSubjectObj.alpExcludedChapters ?? []
                            : [];
                          onChange({
                            ...config,
                            selectedChapters: selectedSubjectObj.chapters.filter(
                              (c) => !excluded.includes(c)
                            ),
                          });
                        }}
                        className="font-semibold text-emerald-700 hover:underline"
                      >
                        {config.smartSyllabus ? "Full ALP" : "Full Book"}
                      </button>
                      <span className="text-slate-300">|</span>
                      <button
                        type="button"
                        onClick={() => {
                          const excluded = config.smartSyllabus
                            ? selectedSubjectObj.alpExcludedChapters ?? []
                            : [];
                          const active = selectedSubjectObj.chapters.filter(
                            (c) => !excluded.includes(c)
                          );
                          onChange({
                            ...config,
                            selectedChapters: active.slice(
                              0,
                              Math.ceil(active.length / 2)
                            ),
                          });
                        }}
                        className="font-semibold text-emerald-700 hover:underline"
                      >
                        1st Half
                      </button>
                      <span className="text-slate-300">|</span>
                      <button
                        type="button"
                        onClick={() =>
                          onChange({ ...config, selectedChapters: [] })
                        }
                        className="text-slate-500 hover:text-slate-800"
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                  <div className="max-h-44 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/50 p-2 space-y-1">
                    {selectedSubjectObj.chapters.map((ch) => {
                      const isAlpExcluded =
                        config.smartSyllabus &&
                        (selectedSubjectObj.alpExcludedChapters ?? []).includes(
                          ch
                        );
                      const checked =
                        !isAlpExcluded && config.selectedChapters.includes(ch);
                      return (
                        <label
                          key={ch}
                          className={
                            isAlpExcluded
                              ? "relative flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-slate-400 bg-rose-50/40 cursor-not-allowed opacity-75"
                              : checked
                                ? "relative flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs cursor-pointer transition bg-emerald-50 text-emerald-950 font-medium"
                                : "relative flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs cursor-pointer transition text-slate-700 hover:bg-white"
                          }
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={isAlpExcluded}
                            onChange={() => !isAlpExcluded && toggleChapter(ch)}
                            className="sr-only"
                          />
                          <span
                            className={
                              checked
                                ? "flex h-4 w-4 shrink-0 items-center justify-center rounded border border-emerald-600 bg-emerald-600 text-white"
                                : "flex h-4 w-4 shrink-0 items-center justify-center rounded border border-slate-300 bg-white"
                            }
                          >
                            {checked && <Check className="h-3 w-3" />}
                          </span>
                          <span
                            className={
                              isAlpExcluded
                                ? "leading-snug flex-1 line-through"
                                : "leading-snug flex-1"
                            }
                          >
                            {ch}
                          </span>
                          {isAlpExcluded && (
                            <span className="shrink-0 rounded bg-rose-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-rose-700">
                              ALP Excluded
                            </span>
                          )}
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Optional BISE Lahore Book B (English B / Urdu B) */}
              {isEnglishOrUrdu && (
                <div
                  className={`rounded-xl border p-3 transition ${config.includeBookB
                    ? "border-indigo-300 bg-indigo-50/60"
                    : "border-slate-200 bg-slate-50/60"
                    } `}
                >
                  <div className="flex items-start justify-between gap-2">
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={config.includeBookB}
                        onChange={(e) => {
                          const enabled = e.target.checked;
                          const nextItems =
                            enabled && bookBItems.length === 0
                              ? availableBookBTopics
                                .slice(0, 2)
                                .map((t) => getDefaultBookBConfig(t))
                              : bookBItems;
                          onChange({
                            ...config,
                            includeBookB: enabled,
                            bookBItems: nextItems,
                            selectedBookBTopics: nextItems.map((i) => i.topic),
                          });
                        }}
                        className="mt-0.5 h-4 w-4 rounded accent-indigo-600"
                      />
                      <div>
                        <span className="block text-xs font-bold text-slate-900">
                          Include {bookBLabel}
                        </span>
                        <span className="block text-[11px] leading-snug text-slate-600 mt-0.5">
                          {isUrduSubject
                            ? "اختیاری: اردو ب کے حصے منتخب کریں اور ہر حصے کی تعداد اور نمبر مقرر کریں۔"
                            : "Optional: Select BISE Lahore Book B components and set exact count & marks for each."}
                        </span>
                      </div>
                    </label>
                    <span
                    className={
                      config.includeBookB
                        ? "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold bg-indigo-600 text-white"
                        : "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold bg-slate-200 text-slate-600"
                    }
                    >
                  {config.includeBookB
                    ? `${marks.bookBMarks} Marks`
                    : "OPTIONAL"}
                </span>
                </div>

                  {config.includeBookB && (
            <div className="mt-2.5 pt-2.5 border-t border-indigo-200/70">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-semibold text-indigo-950">
                  Select Components &amp; Counts ({bookBItems.length}/
                  {availableBookBTopics.length})
                </span>
                <div className="flex items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      const allItems = availableBookBTopics.map((t) => {
                        const existing = bookBItems.find(
                          (i) => i.topic === t
                        );
                        return existing || getDefaultBookBConfig(t);
                      });
                      onChange({
                        ...config,
                        bookBItems: allItems,
                        selectedBookBTopics: allItems.map(
                          (i) => i.topic
                        ),
                      });
                    }}
                    className="font-semibold text-indigo-700 hover:underline"
                  >
                    All
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...config,
                        bookBItems: [],
                        selectedBookBTopics: [],
                      })
                    }
                    className="text-slate-500 hover:text-slate-800"
                  >
                    Clear
                  </button>
                </div>
              </div>
              <div className="max-h-96 overflow-y-auto rounded-lg border border-indigo-200/80 bg-white p-1.5 space-y-1.5">
                {availableBookBTopics.map((topic) => {
                  const itemCfg = bookBItems.find(
                    (i) => i.topic === topic
                  );
                  const checked = Boolean(itemCfg);
                  const subTopics = getBookBSubTopics(topic, config.className);
                  const bookBAlp = getBookBAlpDetails(topic, config.className);
                  const selectedSubs = itemCfg?.selectedSubTopics ?? [];
                  const isExpanded = expandedBookBTopic === topic;

                  return (
                    <div
                      key={topic}
                      className={
                        checked
                          ? "rounded-md border transition border-indigo-200 bg-indigo-50/70"
                          : "rounded-md border transition border-transparent hover:bg-slate-50"
                      }
                    >
                      <label
                        className={
                          checked
                            ? "relative flex items-center gap-2 px-2 py-1.5 text-xs cursor-pointer text-indigo-950 font-semibold"
                            : "relative flex items-center gap-2 px-2 py-1.5 text-xs cursor-pointer text-slate-700"
                        }
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            toggleBookBTopic(topic);
                            if (!checked && subTopics.length > 0) {
                              setExpandedBookBTopic(topic);
                            }
                          }}
                          className="sr-only"
                        />
                        <span
                          className={
                            checked
                              ? "flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border border-indigo-600 bg-indigo-600 text-white"
                              : "flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border border-slate-300 bg-white"
                          }
                        >
                          {checked && <Check className="h-2.5 w-2.5" />}
                        </span>
                        <span className="leading-snug flex-1">
                          {topic}
                        </span>
                      </label>

                      {checked && itemCfg && (
                        <div className="px-2 pb-2 pt-0.5 space-y-2">
                          <div className="grid grid-cols-2 gap-2">
                            <div className="flex items-center justify-between gap-1.5 rounded bg-white border border-indigo-200/70 px-2 py-1">
                              <span className="text-[10px] font-medium text-slate-600">
                                {getBookBCountLabel(topic)}:
                              </span>
                              <input
                                type="number"
                                min={1}
                                max={20}
                                value={itemCfg.count}
                                onChange={(e) =>
                                  updateBookBItem(
                                    topic,
                                    "count",
                                    Number(e.target.value)
                                  )
                                }
                                className="w-12 rounded border border-slate-200 px-1.5 py-0.5 text-center text-xs font-bold text-slate-900 focus:border-indigo-500 focus:outline-none"
                              />
                            </div>
                            <div className="flex items-center justify-between gap-1.5 rounded bg-white border border-indigo-200/70 px-2 py-1">
                              <span className="text-[10px] font-medium text-slate-600">
                                Marks:
                              </span>
                              <input
                                type="number"
                                min={1}
                                max={30}
                                value={itemCfg.marks}
                                onChange={(e) =>
                                  updateBookBItem(
                                    topic,
                                    "marks",
                                    Number(e.target.value)
                                  )
                                }
                                className="w-12 rounded border border-slate-200 px-1.5 py-0.5 text-center text-xs font-bold text-indigo-800 focus:border-indigo-500 focus:outline-none"
                              />
                            </div>
                          </div>

                          {/* Expandable Syllabus Contents Checklist (Letters, Comprehensions, Tenses, Stories, etc.) */}
                          {subTopics.length > 0 && (
                            <div className="rounded-md border border-indigo-200/70 bg-white overflow-hidden">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedBookBTopic(
                                    isExpanded ? null : topic
                                  )
                                }
                                className="flex w-full items-center justify-between px-2 py-1.5 text-[11px] font-semibold text-indigo-900 hover:bg-indigo-50/50 transition"
                              >
                                <span>
                                  Syllabus Contents{" "}
                                  <span className="font-normal text-slate-500">
                                    (
                                    {selectedSubs.length > 0
                                      ? `${selectedSubs.length}/${subTopics.length} selected`
                                      : `All ${subTopics.length} — click to pick`}
                                    )
                                  </span>
                                </span>
                                {isExpanded ? (
                                  <ChevronUp className="h-3.5 w-3.5 text-indigo-500" />
                                ) : (
                                  <ChevronDown className="h-3.5 w-3.5 text-indigo-500" />
                                )}
                              </button>

                              {isExpanded && (
                                <div className="border-t border-indigo-100 p-1.5 space-y-1.5">
                                  {config.smartSyllabus && bookBAlp.alpNote && (
                                    <div className="rounded bg-emerald-50 border border-emerald-200/80 px-2 py-1 text-[10px] leading-snug text-emerald-900">
                                      {bookBAlp.alpNote}
                                    </div>
                                  )}
                                  <div className="flex items-center justify-between px-1 pb-0.5 text-[10px]">
                                    <span className="text-slate-500">
                                      Pick specific items (or leave empty for any)
                                    </span>
                                    <div className="flex items-center gap-1.5">
                                      {config.smartSyllabus && (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setBookBSubTopics(topic, [
                                                ...bookBAlp.alpCoreSubTopics,
                                              ])
                                            }
                                            className="font-semibold text-emerald-700 hover:underline"
                                          >
                                            ALP Core
                                          </button>
                                          <span className="text-slate-300">|</span>
                                        </>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const excluded = config.smartSyllabus
                                            ? bookBAlp.excludedSubTopics
                                            : [];
                                          setBookBSubTopics(
                                            topic,
                                            subTopics.filter(
                                              (s) => !excluded.includes(s)
                                            )
                                          );
                                        }}
                                        className="font-semibold text-indigo-700 hover:underline"
                                      >
                                        {config.smartSyllabus ? "All ALP" : "All"}
                                      </button>
                                      <span className="text-slate-300">|</span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setBookBSubTopics(topic, [])
                                        }
                                        className="text-slate-500 hover:text-slate-800"
                                      >
                                        Clear
                                      </button>
                                    </div>
                                  </div>
                                  <div className="max-h-40 overflow-y-auto space-y-0.5">
                                    {subTopics.map((sub) => {
                                      const isSubAlpExcluded =
                                        config.smartSyllabus &&
                                        bookBAlp.excludedSubTopics.includes(
                                          sub
                                        );
                                      const subChecked =
                                        !isSubAlpExcluded &&
                                        selectedSubs.includes(sub);
                                      return (
                                        <label
                                          key={sub}
                                          className={
                                            isSubAlpExcluded
                                              ? "relative flex items-center gap-2 rounded px-1.5 py-1 text-[11px] text-slate-400 bg-rose-50/40 cursor-not-allowed opacity-75"
                                              : subChecked
                                                ? "relative flex items-center gap-2 rounded px-1.5 py-1 text-[11px] cursor-pointer bg-indigo-50 text-indigo-950 font-medium"
                                                : "relative flex items-center gap-2 rounded px-1.5 py-1 text-[11px] cursor-pointer text-slate-600 hover:bg-slate-50"
                                          }
                                        >
                                          <input
                                            type="checkbox"
                                            checked={subChecked}
                                            disabled={isSubAlpExcluded}
                                            onChange={() =>
                                              !isSubAlpExcluded &&
                                              toggleBookBSubTopic(topic, sub)
                                            }
                                            className="sr-only"
                                          />
                                          <span
                                            className={
                                              subChecked
                                                ? "flex h-3 w-3 shrink-0 items-center justify-center rounded border border-indigo-600 bg-indigo-600 text-white"
                                                : "flex h-3 w-3 shrink-0 items-center justify-center rounded border border-slate-300 bg-white"
                                            }
                                          >
                                            {subChecked && (
                                              <Check className="h-2 w-2" />
                                            )}
                                          </span>
                                          <span
                                            className={
                                              isSubAlpExcluded
                                                ? "leading-snug flex-1 line-through"
                                                : "leading-snug flex-1"
                                            }
                                          >
                                            {sub}
                                          </span>
                                          {isSubAlpExcluded && (
                                            <span className="shrink-0 rounded bg-rose-100 px-1 py-0.5 text-[8px] font-bold uppercase text-rose-700">
                                              ALP Excluded
                                            </span>
                                          )}
                                        </label>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
        )
}

        {/* Custom Topics */}
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Custom Topics / Specific Focus (Optional)
          </label>
          <input
            type="text"
            value={config.customTopics}
            onChange={(e) =>
              onChange({ ...config, customTopics: e.target.value })
            }
            placeholder="e.g. Numericals only, Equations of motion, Vernier Callipers"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
          />
        </div>
      </div >
          )}
    </div >

  {/* SECTION 2: MARKS & QUESTIONS BREAKDOWN */ }
  < div >
    <button
      type="button"
      onClick={() =>
        setOpenSection(openSection === "marks" ? "header" : "marks")
      }
      className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-slate-50 transition"
    >
      <div className="flex items-center gap-2">
        <Sliders className="h-4 w-4 text-emerald-600" />
        <span className="text-sm font-semibold text-slate-800">
          2. Marks, MCQs, Short & Long Questions
        </span>
      </div>
      {openSection === "marks" ? (
        <ChevronUp className="h-4 w-4 text-slate-400" />
      ) : (
        <ChevronDown className="h-4 w-4 text-slate-400" />
      )}
    </button>

    {
      openSection === "marks" && (
        <div className="px-4 pb-5 pt-1 space-y-4">
          {/* MCQs Card */}
          <div className="rounded-xl border border-slate-200 p-3 space-y-3 bg-slate-50/50">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.mcq.enabled}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      mcq: { ...config.mcq, enabled: e.target.checked },
                    })
                  }
                  className="h-4 w-4 rounded accent-emerald-600"
                />
                Objective Part — MCQs
              </label>
              <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                {marks.objectiveMarks} Marks
              </span>
            </div>
            {config.mcq.enabled && (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Total MCQs
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={config.mcq.count}
                    onChange={(e) =>
                      onChange({
                        ...config,
                        mcq: {
                          ...config.mcq,
                          count: Math.max(1, Number(e.target.value) || 1),
                        },
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Marks Each
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={config.mcq.marksPerQuestion}
                    onChange={(e) =>
                      onChange({
                        ...config,
                        mcq: {
                          ...config.mcq,
                          marksPerQuestion: Math.max(
                            1,
                            Number(e.target.value) || 1
                          ),
                        },
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Short Questions Sections */}
          <div className="rounded-xl border border-slate-200 p-3 space-y-3 bg-slate-50/50">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">
                Short Question Blocks
              </span>
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                  {marks.shortMarks} Marks
                </span>
                <button
                  type="button"
                  onClick={addShortSection}
                  className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-slate-700 transition"
                >
                  <Plus className="h-3 w-3" /> Add Block
                </button>
              </div>
            </div>

            {config.shortSections.length === 0 ? (
              <p className="text-xs text-slate-500 italic">
                No short question sections. Click &quot;Add Block&quot; to
                include short questions.
              </p>
            ) : (
              <div className="space-y-2.5">
                {config.shortSections.map((sec, idx) => (
                  <div
                    key={sec.id}
                    className="rounded-lg border border-slate-200 bg-white p-2.5 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-slate-700">
                        Q.{config.mcq.enabled ? idx + 2 : idx + 1} (Block{" "}
                        {idx + 1})
                      </span>
                      <button
                        type="button"
                        onClick={() => removeShortSection(sec.id)}
                        className="text-slate-400 hover:text-rose-600 transition"
                        aria-label="Remove short section"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[10px] text-slate-500 mb-0.5">
                          Total Given
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={sec.totalQuestions}
                          onChange={(e) =>
                            updateShortSection(
                              sec.id,
                              "totalQuestions",
                              Number(e.target.value)
                            )
                          }
                          className="w-full rounded-md border border-slate-300 px-2 py-1 text-xs font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-500 mb-0.5">
                          To Attempt
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={sec.totalQuestions}
                          value={sec.attemptQuestions}
                          onChange={(e) =>
                            updateShortSection(
                              sec.id,
                              "attemptQuestions",
                              Number(e.target.value)
                            )
                          }
                          className="w-full rounded-md border border-slate-300 px-2 py-1 text-xs font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-500 mb-0.5">
                          Marks Each
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={10}
                          value={sec.marksPerQuestion}
                          onChange={(e) =>
                            updateShortSection(
                              sec.id,
                              "marksPerQuestion",
                              Number(e.target.value)
                            )
                          }
                          className="w-full rounded-md border border-slate-300 px-2 py-1 text-xs font-semibold"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Translation Section (English -> Urdu) — shown when Subject is English */}
          {/english/i.test(config.subject) && (
            <div className="rounded-xl border border-indigo-200 p-3 space-y-3 bg-indigo-50/40">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-xs font-bold text-slate-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.translation?.enabled ?? false}
                    onChange={(e) =>
                      onChange({
                        ...config,
                        translation: {
                          ...(config.translation || {
                            totalPassages: 2,
                            attemptPassages: 1,
                            marksPerPassage: 4,
                          }),
                          enabled: e.target.checked,
                        },
                      })
                    }
                    className="h-4 w-4 rounded accent-indigo-600"
                  />
                  Translation (English → Urdu)
                </label>
                <span className="rounded-md bg-indigo-100 px-2 py-0.5 text-[11px] font-bold text-indigo-800">
                  {marks.translationMarks} Marks
                </span>
              </div>
              <p className="text-[11px] text-slate-600 leading-snug">
                Selects textbook paragraph(s) from your chosen English
                chapters for English-to-Urdu translation (with Urdu Answer
                Key).
              </p>

              {config.translation?.enabled && (
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-0.5">
                      Passages Given
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={6}
                      value={config.translation.totalPassages}
                      onChange={(e) => {
                        const total = Math.max(
                          1,
                          Number(e.target.value) || 1
                        );
                        onChange({
                          ...config,
                          translation: {
                            ...config.translation,
                            totalPassages: total,
                            attemptPassages: Math.min(
                              config.translation.attemptPassages,
                              total
                            ),
                          },
                        });
                      }}
                      className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-0.5">
                      To Attempt
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={config.translation.totalPassages}
                      value={config.translation.attemptPassages}
                      onChange={(e) =>
                        onChange({
                          ...config,
                          translation: {
                            ...config.translation,
                            attemptPassages: Math.min(
                              config.translation.totalPassages,
                              Math.max(1, Number(e.target.value) || 1)
                            ),
                          },
                        })
                      }
                      className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-0.5">
                      Marks Each
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={config.translation.marksPerPassage}
                      onChange={(e) =>
                        onChange({
                          ...config,
                          translation: {
                            ...config.translation,
                            marksPerPassage: Math.max(
                              1,
                              Number(e.target.value) || 1
                            ),
                          },
                        })
                      }
                      className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-semibold"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Long Questions Card */}
          <div className="rounded-xl border border-slate-200 p-3 space-y-3 bg-slate-50/50">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.long.enabled}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      long: { ...config.long, enabled: e.target.checked },
                    })
                  }
                  className="h-4 w-4 rounded accent-emerald-600"
                />
                Long / Detailed Questions
              </label>
              <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                {marks.longMarks} Marks
              </span>
            </div>

            {config.long.enabled && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      Total Given
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={8}
                      value={config.long.totalQuestions}
                      onChange={(e) => {
                        const total = Math.max(
                          1,
                          Number(e.target.value) || 1
                        );
                        onChange({
                          ...config,
                          long: {
                            ...config.long,
                            totalQuestions: total,
                            attemptQuestions: Math.min(
                              config.long.attemptQuestions,
                              total
                            ),
                          },
                        });
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      To Attempt
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={config.long.totalQuestions}
                      value={config.long.attemptQuestions}
                      onChange={(e) =>
                        onChange({
                          ...config,
                          long: {
                            ...config.long,
                            attemptQuestions: Math.min(
                              config.long.totalQuestions,
                              Math.max(1, Number(e.target.value) || 1)
                            ),
                          },
                        })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-0.5">
                  <input
                    type="checkbox"
                    checked={config.long.hasSubParts}
                    onChange={(e) =>
                      onChange({
                        ...config,
                        long: {
                          ...config.long,
                          hasSubParts: e.target.checked,
                        },
                      })
                    }
                    className="h-3.5 w-3.5 rounded accent-emerald-600"
                  />
                  Split into Part (a) Theory & Part (b) Numerical (BISE
                  style)
                </label>

                {config.long.hasSubParts ? (
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">
                        Part (a) Marks
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={15}
                        value={config.long.partAMarks}
                        onChange={(e) =>
                          onChange({
                            ...config,
                            long: {
                              ...config.long,
                              partAMarks: Math.max(
                                1,
                                Number(e.target.value) || 1
                              ),
                            },
                          })
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">
                        Part (b) Marks
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={15}
                        value={config.long.partBMarks}
                        onChange={(e) =>
                          onChange({
                            ...config,
                            long: {
                              ...config.long,
                              partBMarks: Math.max(
                                1,
                                Number(e.target.value) || 1
                              ),
                            },
                          })
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium"
                      />
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      Marks per Long Question
                    </label>
                    <input
                      type="number"
                      min={2}
                      max={25}
                      value={config.long.marksPerQuestion}
                      onChange={(e) =>
                        onChange({
                          ...config,
                          long: {
                            ...config.long,
                            marksPerQuestion: Math.max(
                              2,
                              Number(e.target.value) || 2
                            ),
                          },
                        })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium"
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )
    }
  </div >

  {/* SECTION 3: PAPER HEADER & BRANDING */ }
  < div >
    <button
      type="button"
      onClick={() =>
        setOpenSection(openSection === "header" ? "syllabus" : "header")
      }
      className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-slate-50 transition"
    >
      <div className="flex items-center gap-2">
        <FileText className="h-4 w-4 text-emerald-600" />
        <span className="text-sm font-semibold text-slate-800">
          3. Header, School Name & Options
        </span>
      </div>
      {openSection === "header" ? (
        <ChevronUp className="h-4 w-4 text-slate-400" />
      ) : (
        <ChevronDown className="h-4 w-4 text-slate-400" />
      )}
    </button>

    {
      openSection === "header" && (
        <div className="px-4 pb-5 pt-1 space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              School / Academy Name
            </label>
            <input
              type="text"
              value={config.institutionName}
              onChange={(e) =>
                onChange({ ...config, institutionName: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Subtitle / Campus / Series
            </label>
            <input
              type="text"
              value={config.institutionSubtitle}
              onChange={(e) =>
                onChange({ ...config, institutionSubtitle: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Time Allowed
              </label>
              <input
                type="text"
                value={config.timeAllowed}
                onChange={(e) =>
                  onChange({ ...config, timeAllowed: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Test Date
              </label>
              <input
                type="date"
                value={config.date}
                onChange={(e) =>
                  onChange({ ...config, date: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Watermark Logo & Text */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800">
                Watermark Logo (Optional)
              </label>
              {config.watermarkLogo && (
                <button
                  type="button"
                  onClick={() =>
                    onChange({ ...config, watermarkLogo: "" })
                  }
                  className="text-[11px] font-semibold text-rose-600 hover:underline"
                >
                  Remove Logo
                </button>
              )}
            </div>

            {config.watermarkLogo ? (
              <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={config.watermarkLogo}
                  alt="Watermark logo preview"
                  className="h-12 w-12 rounded object-contain bg-slate-50 p-1 border border-slate-100"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-semibold text-emerald-700">
                    Logo added as centered watermark
                  </p>
                  <label className="inline-block mt-1 text-[11px] font-medium text-slate-600 hover:text-emerald-700 underline cursor-pointer">
                    Change image
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          const dataUrl = String(reader.result || "");
                          const img = new Image();
                          img.onload = () => {
                            const maxDim = 700;
                            const scale = Math.min(
                              1,
                              maxDim / Math.max(img.width, img.height)
                            );
                            const canvas = document.createElement("canvas");
                            canvas.width = Math.round(img.width * scale);
                            canvas.height = Math.round(img.height * scale);
                            const ctx = canvas.getContext("2d");
                            if (ctx) {
                              ctx.drawImage(
                                img,
                                0,
                                0,
                                canvas.width,
                                canvas.height
                              );
                              onChange({
                                ...config,
                                watermarkLogo: canvas.toDataURL("image/png"),
                              });
                            } else {
                              onChange({ ...config, watermarkLogo: dataUrl });
                            }
                          };
                          img.src = dataUrl;
                        };
                        reader.readAsDataURL(file);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>
              </div>
            ) : (
              <label className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-600 hover:border-emerald-500 hover:text-emerald-700 cursor-pointer transition">
                <ImagePlus className="h-4 w-4" />
                <span>Upload School / Academy Logo (PNG, JPG)</span>
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      const dataUrl = String(reader.result || "");
                      const img = new Image();
                      img.onload = () => {
                        const maxDim = 700;
                        const scale = Math.min(
                          1,
                          maxDim / Math.max(img.width, img.height)
                        );
                        const canvas = document.createElement("canvas");
                        canvas.width = Math.round(img.width * scale);
                        canvas.height = Math.round(img.height * scale);
                        const ctx = canvas.getContext("2d");
                        if (ctx) {
                          ctx.drawImage(
                            img,
                            0,
                            0,
                            canvas.width,
                            canvas.height
                          );
                          onChange({
                            ...config,
                            watermarkLogo: canvas.toDataURL("image/png"),
                          });
                        } else {
                          onChange({ ...config, watermarkLogo: dataUrl });
                        }
                      };
                      img.src = dataUrl;
                    };
                    reader.readAsDataURL(file);
                    e.target.value = "";
                  }}
                />
              </label>
            )}

            {(config.watermarkLogo || config.watermarkText.trim()) && (
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <div>
                  <div className="flex items-center justify-between text-[10px] font-semibold text-slate-600 mb-0.5">
                    <span>Opacity</span>
                    <span>{config.watermarkOpacity ?? 10}%</span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={30}
                    step={1}
                    value={config.watermarkOpacity ?? 10}
                    onChange={(e) =>
                      onChange({
                        ...config,
                        watermarkOpacity: Number(e.target.value),
                      })
                    }
                    className="w-full accent-emerald-600"
                  />
                </div>
                {config.watermarkLogo && (
                  <div>
                    <div className="flex items-center justify-between text-[10px] font-semibold text-slate-600 mb-0.5">
                      <span>Logo Size</span>
                      <span>{config.watermarkSize ?? 280}px</span>
                    </div>
                    <input
                      type="range"
                      min={140}
                      max={440}
                      step={10}
                      value={config.watermarkSize ?? 280}
                      onChange={(e) =>
                        onChange({
                          ...config,
                          watermarkSize: Number(e.target.value),
                        })
                      }
                      className="w-full accent-emerald-600"
                    />
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Watermark Text (Optional)
              </label>
              <input
                type="text"
                value={config.watermarkText}
                onChange={(e) =>
                  onChange({ ...config, watermarkText: e.target.value })
                }
                placeholder="e.g. LAHORE ACADEMY"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Academy / School Custom Paper Design */}
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-xs font-bold text-indigo-950">
                <Building2 className="h-3.5 w-3.5 text-indigo-600" />
                Academy Custom Paper Design
              </span>
              {!hasCustomDesign && (
                <Link
                  href="/dashboard?tab=billing&plan=academy_standard"
                  className="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-indigo-700"
                >
                  <Lock className="h-2.5 w-2.5" /> Academy Plan
                </Link>
              )}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: "classic", label: "Classic BISE", free: true },
                  { id: "academy-modern", label: "Academy Modern", free: false },
                  { id: "school-double", label: "School Formal", free: false },
                ] as const
              ).map((st) => {
                const locked = !st.free && !hasCustomDesign;
                const active = (config.paperDesignStyle || "classic") === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    disabled={locked}
                    onClick={() =>
                      onChange({ ...config, paperDesignStyle: st.id })
                    }
                    className={
                      active
                        ? "rounded-lg border border-indigo-600 bg-indigo-600 px-2 py-1.5 text-[10px] font-bold text-white transition"
                        : locked
                          ? "rounded-lg border border-slate-200 bg-slate-100 px-2 py-1.5 text-[10px] font-semibold text-slate-400 cursor-not-allowed"
                          : "rounded-lg border border-indigo-200 bg-white px-2 py-1.5 text-[10px] font-bold text-indigo-900 hover:bg-indigo-50 transition"
                    }
                  >
                    {st.label}
                  </button>
                );
              })}
            </div>
            {hasCustomDesign ? (
              <div>
                <label className="block text-[11px] font-semibold text-indigo-900 mb-1">
                  Custom Academy Footer Tagline (Optional)
                </label>
                <input
                  type="text"
                  value={config.customFooterNote || ""}
                  onChange={(e) =>
                    onChange({ ...config, customFooterNote: e.target.value })
                  }
                  placeholder="e.g. Unique Science Academy • Campus-1 • 0300-1234567"
                  className="w-full rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                />
              </div>
            ) : (
              <p className="text-[10px] text-indigo-900/80">
                Upgrade to <strong>Academy / School (Rs. 7,500/mo)</strong> to
                unlock custom branded test paper layouts &amp; custom academy
                footers.
              </p>
            )}
          </div>

          <div className="space-y-2 pt-1">
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={config.showStudentFields}
                onChange={(e) =>
                  onChange({
                    ...config,
                    showStudentFields: e.target.checked,
                  })
                }
                className="h-4 w-4 rounded accent-emerald-600"
              />
              Show Student Name / Roll No. / Section bar
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={config.includeAnswerKey}
                onChange={(e) =>
                  onChange({
                    ...config,
                    includeAnswerKey: e.target.checked,
                  })
                }
                className="h-4 w-4 rounded accent-emerald-600"
              />
              Generate Answer Key & Marking Scheme
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Extra Instructions for Gemini AI (Optional)
            </label>
            <textarea
              rows={2}
              value={config.customInstructions}
              onChange={(e) =>
                onChange({ ...config, customInstructions: e.target.value })
              }
              placeholder="e.g. Focus on past 5 years Lahore Board important questions, include 2 numericals..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>
      )
    }
  </div >
      </div >

    {/* Sticky Generate CTA */ }
    < div className = "shrink-0 border-t border-slate-200 bg-white p-4" >
      <button
        type="button"
        onClick={onGenerate}
        disabled={isGenerating || marks.totalMarks === 0}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-md shadow-emerald-600/20 hover:bg-emerald-700 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed transition"
      >
        {isGenerating ? (
          <>
            <Loader2 className="h-4.5 w-4.5 animate-spin" />
            Generating Paper with Gemini...
          </>
        ) : (
          <>
            <Sparkles className="h-4.5 w-4.5" />
            Generate Test Paper ({marks.totalMarks} Marks)
          </>
        )}
      </button>
      </div >
    </aside >
  );
}
