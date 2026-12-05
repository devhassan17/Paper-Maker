"use client";

import React, { useMemo, useState } from "react";
import {
  BookOpen,
  Calculator,
  Check,
  ChevronDown,
  ChevronUp,
  FileText,
  Languages,
  Loader2,
  Plus,
  Sliders,
  Sparkles,
  Trash2,
} from "lucide-react";
import { BOARDS, CURRICULUM } from "@/data/curriculum";
import {
  calculatePaperMarks,
  DifficultyLevel,
  Medium,
  PaperConfig,
  QuestionSource,
} from "@/types/paper";

interface ConfigSidebarProps {
  config: PaperConfig;
  onChange: (next: PaperConfig) => void;
  onGenerate: () => void;
  isGenerating: boolean;
}

export function ConfigSidebar({
  config,
  onChange,
  onGenerate,
  isGenerating,
}: ConfigSidebarProps) {
  const [openSection, setOpenSection] = useState<
    "syllabus" | "marks" | "header"
  >("syllabus");
  const [customClassMode, setCustomClassMode] = useState(false);
  const [customSubjectMode, setCustomSubjectMode] = useState(false);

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

  const toggleBookBTopic = (topic: string) => {
    const exists = config.selectedBookBTopics.includes(topic);
    const next = exists
      ? config.selectedBookBTopics.filter((t) => t !== topic)
      : [...config.selectedBookBTopics, topic];
    onChange({ ...config, selectedBookBTopics: next });
  };

  const toggleChapter = (chapter: string) => {
    const exists = config.selectedChapters.includes(chapter);
    const next = exists
      ? config.selectedChapters.filter((c) => c !== chapter)
      : [...config.selectedChapters, chapter];
    onChange({ ...config, selectedChapters: next });
  };

  const addShortSection = () => {
    onChange({
      ...config,
      shortSections: [
        ...config.shortSections,
        {
          id: `short-${Date.now()}`,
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
                  <div className="flex items-center gap-2 text-[11px] text-emerald-100/90">
                    <span>MCQs: {marks.objectiveMarks}</span>
                    <span>•</span>
                    <span>Short: {marks.shortMarks}</span>
                    <span>•</span>
                    <span>Long: {marks.longMarks}</span>
                  </div>
                </div>
              </div>

              {/* Scrollable Builder Controls */}
              <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
                <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-200">
                  {/* Quick Presets */}
                  <div className="p-4 bg-slate-50/60">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                      Quick BISE Lahore Presets
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {PAPER_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => onChange(preset.apply(config))}
                          className="group text-left rounded-xl border border-slate-200 bg-white p-2.5 hover:border-emerald-500 hover:bg-emerald-50/40 transition shadow-2xs"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-semibold text-slate-800 group-hover:text-emerald-800 leading-tight">
                              {preset.name}
                            </span>
                          </div>
                          <p className="mt-1 text-[10px] leading-snug text-slate-500 line-clamp-2">
                            {preset.description}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* SECTION 1: SYLLABUS & MEDIUM */}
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
                                  onChange={(e) =>
                                    onChange({ ...config, smartSyllabus: e.target.checked })
                                  }
                                  className="mt-0.5 h-4 w-4 rounded accent-emerald-600"
                                />
                                <div>
                                  <span className="block text-xs font-bold text-slate-900">
                                    Punjab Govt Smart Syllabus (ALP / PECTAA)
                                  </span>
                                  <span className="block text-[11px] leading-snug text-slate-600 mt-0.5">
                                    Tells Gemini on every paper to include only Smart
                                    Syllabus (ALP) topics &amp; SLOs and skip omitted
                                    portions.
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
                                    onClick={() =>
                                      onChange({
                                        ...config,
                                        selectedChapters: [...selectedSubjectObj.chapters],
                                      })
                                    }
                                    className="font-semibold text-emerald-700 hover:underline"
                                  >
                                    Full Book
                                  </button>
                                  <span className="text-slate-300">|</span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onChange({
                                        ...config,
                                        selectedChapters: selectedSubjectObj.chapters.slice(
                                          0,
                                          Math.ceil(selectedSubjectObj.chapters.length / 2)
                                        ),
                                      })
                                    }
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
                                  const checked = config.selectedChapters.includes(ch);
                                  return (
                                    <label
                                      key={ch}
                                      className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs cursor-pointer transition ${checked
                                        ? "bg-emerald-50 text-emerald-950 font-medium"
                                        : "text-slate-700 hover:bg-white"
                                        }`}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() => toggleChapter(ch)}
                                        className="sr-only"
                                      />
                                      <span
                                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${checked
                                          ? "border-emerald-600 bg-emerald-600 text-white"
                                          : "border-slate-300 bg-white"
                                          }`}
                                      >
                                        {checked && <Check className="h-3 w-3" />}
                                      </span>
                                      <span className="leading-snug">{ch}</span>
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
                                }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <label className="flex items-start gap-2 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={config.includeBookB}
                                    onChange={(e) => {
                                      const enabled = e.target.checked;
                                      onChange({
                                        ...config,
                                        includeBookB: enabled,
                                        selectedBookBTopics:
                                          enabled && config.selectedBookBTopics.length === 0
                                            ? availableBookBTopics.slice(0, 4)
                                            : config.selectedBookBTopics,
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
                                        ? "اختیاری: اردو ب (خطوط، درخواست، مکالمہ، کہانی، مضمون اور قواعد) شامل کریں۔"
                                        : "Optional: Include BISE Lahore Grammar & Composition (Letters, Stories, Essays, Voice/Narration, Comprehension)."}
                                    </span>
                                  </div>
                                </label>
                                <span
                                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${config.includeBookB
                                    ? "bg-indigo-600 text-white"
                                    : "bg-slate-200 text-slate-600"
                                    }`}
                                >
                                  {config.includeBookB ? "INCLUDED" : "OPTIONAL"}
                                </span>
                              </div>

                              {config.includeBookB && (
                                <div className="mt-2.5 pt-2.5 border-t border-indigo-200/70">
                                  <div className="flex items-center justify-between mb-1.5">
                                    <span className="text-[11px] font-semibold text-indigo-950">
                                      Select Book B Topics ({config.selectedBookBTopics.length}/
                                      {availableBookBTopics.length})
                                    </span>
                                    <div className="flex items-center gap-2 text-[11px]">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onChange({
                                            ...config,
                                            selectedBookBTopics: [...availableBookBTopics],
                                          })
                                        }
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
                                            selectedBookBTopics: [],
                                          })
                                        }
                                        className="text-slate-500 hover:text-slate-800"
                                      >
                                        Clear
                                      </button>
                                    </div>
                                  </div>
                                  <div className="max-h-36 overflow-y-auto rounded-lg border border-indigo-200/80 bg-white p-1.5 space-y-1">
                                    {availableBookBTopics.map((topic) => {
                                      const checked =
                                        config.selectedBookBTopics.includes(topic);
                                      return (
                                        <label
                                          key={topic}
                                          className={`flex items-center gap-2 rounded-md px-2 py-1 text-xs cursor-pointer transition ${checked
                                            ? "bg-indigo-50 text-indigo-950 font-medium"
                                            : "text-slate-700 hover:bg-slate-50"
                                            }`}
                                        >
                                          <input
                                            type="checkbox"
                                            checked={checked}
                                            onChange={() => toggleBookBTopic(topic)}
                                            className="sr-only"
                                          />
                                          <span
                                            className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border ${checked
                                              ? "border-indigo-600 bg-indigo-600 text-white"
                                              : "border-slate-300 bg-white"
                                              }`}
                                          >
                                            {checked && <Check className="h-2.5 w-2.5" />}
                                          </span>
                                          <span className="leading-snug">{topic}</span>
                                        </label>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}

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
                        </div>
                      )}
                    </div>

                    {/* SECTION 2: MARKS & QUESTIONS BREAKDOWN */}
                    <div>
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

                      {openSection === "marks" && (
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
                      )}
                    </div>

                    {/* SECTION 3: PAPER HEADER & BRANDING */}
                    <div>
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

                      {openSection === "header" && (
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

                          <div>
                            <label className="block text-xs font-semibold text-slate-600 mb-1">
                              Watermark Text (Optional)
                            </label>
                            <input
                              type="text"
                              value={config.watermarkText}
                              onChange={(e) =>
                                onChange({ ...config, watermarkText: e.target.value })
                              }
                              placeholder="e.g. LAHORE ACADEMY"
                              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
                            />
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
                      )}
                    </div>
                  </div>

                  {/* Sticky Generate CTA */}
                  <div className="border-t border-slate-200 bg-white p-4">
                    <div className="shrink-0 border-t border-slate-200 bg-white p-4">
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
                    </div>
                  </aside>
                  );
                  {/* Sticky Generate CTA */}
                  <div className="shrink-0 border-t border-slate-200 bg-white p-4">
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
                  </div>
                </aside>
                );
}

