import { NextRequest, NextResponse } from "next/server";
import {
  addActivityLog,
  incrementPapersGenerated,
  recordGeneratedPaperLog,
} from "@/lib/db";
import {
  buildGeneratePaperPrompt,
  createGeminiClient,
  generateStructuredWithFallback,
  PAPER_RESPONSE_SCHEMA,
} from "@/lib/gemini";
import { extractRequestMeta } from "@/lib/requestMeta";
import { getAuthenticatedContext } from "@/lib/session";
import {
  BookBSection,
  calculatePaperMarks,
  GeneratedPaper,
  LongQuestion,
  McqQuestion,
  PaperConfig,
  ShortSection,
  TranslationPassage,
  TranslationSection,
} from "@/types/paper";

export const maxDuration = 60;

interface RawMcq {
  textEn?: string;
  textUr?: string;
  optionsEn?: string[];
  optionsUr?: string[];
  correctIndex?: number;
  chapter?: string;
  source?: "exercise" | "in-chapter";
  explanationEn?: string;
  explanationUr?: string;
}

interface RawShortSection {
  instructionEn?: string;
  instructionUr?: string;
  questions?: Array<{
    textEn?: string;
    textUr?: string;
    chapter?: string;
    source?: "exercise" | "in-chapter";
    answerKeyEn?: string;
    answerKeyUr?: string;
  }>;
}

interface RawLongQuestion {
  partAEn?: string;
  partAUr?: string;
  partBEn?: string;
  partBUr?: string;
  chapter?: string;
  source?: "exercise" | "in-chapter";
  answerKeyEn?: string;
  answerKeyUr?: string;
}

interface RawTranslationPassage {
  paragraphEn?: string;
  urduTranslation?: string;
  chapter?: string;
  source?: "exercise" | "in-chapter";
}

interface RawBookBSection {
  topic?: string;
  instructionEn?: string;
  instructionUr?: string;
  passageText?: string;
  items?: Array<{
    textEn?: string;
    textUr?: string;
    answerKeyEn?: string;
    answerKeyUr?: string;
  }>;
}

interface RawPaperResponse {
  mcqs?: RawMcq[];
  shortSections?: RawShortSection[];
  translationInstructionEn?: string;
  translationInstructionUr?: string;
  translationPassages?: RawTranslationPassage[];
  longSectionInstructionEn?: string;
  longSectionInstructionUr?: string;
  longQuestions?: RawLongQuestion[];
  bookBSections?: RawBookBSection[];
}

function padFourOptions(arr?: string[]): [string, string, string, string] {
  const safe = Array.isArray(arr) ? arr.slice(0, 4) : [];
  while (safe.length < 4) safe.push("");
  return [safe[0] ?? "", safe[1] ?? "", safe[2] ?? "", safe[3] ?? ""];
}

export async function POST(req: NextRequest) {
  try {
    const authCtx = await getAuthenticatedContext();
    if (!authCtx) {
      return NextResponse.json(
        { error: "Please sign in to generate exam papers.", code: "AUTH_REQUIRED" },
        { status: 401 }
      );
    }

    if (authCtx.publicUser.effectiveStatus === "suspended") {
      return NextResponse.json(
        { error: "Your account is suspended. Contact Main Admin.", code: "SUSPENDED" },
        { status: 403 }
      );
    }

    if (!authCtx.publicUser.canGenerate) {
      const reason = authCtx.publicUser.limitReason;
      const errorText =
        reason === "daily_limit_reached"
          ? `Daily limit reached (${authCtx.publicUser.papersToday}/${authCtx.publicUser.dailyLimit} papers today on ${authCtx.publicUser.planLabel}). Your daily limit resets at midnight PKT — or upgrade to a higher plan (6, 10, or 25 papers/day) in Billing.`
          : `Your free trial (${authCtx.publicUser.trialLimit} free papers) has ended or your monthly subscription expired. Choose an Individual Teacher (Rs. ${authCtx.settings.accountPricePkr.toLocaleString()}/mo) or Academy (Rs. ${authCtx.settings.academyStandardPricePkr.toLocaleString()}/mo) plan in Billing.`;
      return NextResponse.json(
        {
          error: errorText,
          code: reason === "daily_limit_reached" ? "DAILY_LIMIT_REACHED" : "UPGRADE_REQUIRED",
        },
        { status: reason === "daily_limit_reached" ? 429 : 402 }
      );
    }

    const body = (await req.json()) as { config?: PaperConfig };
    const config = body?.config;

    if (!config) {
      return NextResponse.json(
        { error: "Missing paper configuration." },
        { status: 400 }
      );
    }

    const userKey =
      authCtx.user.role === "admin" ? req.headers.get("x-gemini-api-key") : null;
    const ai = createGeminiClient(userKey);
    const modelName =
      (authCtx.user.role === "admin" ? config.model : "") ||
      authCtx.settings.defaultGeminiModel ||
      "gemini-3.5-flash-lite";
    const prompt = buildGeneratePaperPrompt(config);

    const rawText = await generateStructuredWithFallback(
      ai,
      modelName,
      prompt,
      PAPER_RESPONSE_SCHEMA,
      0.7
    );
    if (!rawText) {
      return NextResponse.json(
        { error: "Gemini returned an empty response. Please try again." },
        { status: 502 }
      );
    }

    const parsed = JSON.parse(rawText) as RawPaperResponse;
    const marks = calculatePaperMarks(config);

    const mcqs: McqQuestion[] = config.mcq.enabled
      ? (parsed.mcqs ?? []).slice(0, config.mcq.count).map((q, idx) => ({
        id: `mcq-${Date.now()}-${idx}`,
        textEn: q.textEn ?? "",
        textUr: q.textUr ?? "",
        optionsEn: padFourOptions(q.optionsEn),
        optionsUr: padFourOptions(q.optionsUr),
        correctIndex:
          typeof q.correctIndex === "number" &&
            q.correctIndex >= 0 &&
            q.correctIndex <= 3
            ? q.correctIndex
            : 0,
        chapter: q.chapter ?? "",
        source: q.source === "in-chapter" ? "in-chapter" : "exercise",
        explanationEn: q.explanationEn ?? "",
        explanationUr: q.explanationUr ?? "",
      }))
      : [];

    const startShortQNum = config.mcq.enabled ? 2 : 1;

    const shortSections: ShortSection[] = config.shortSections.map(
      (secCfg, sIdx) => {
        const rawSec = parsed.shortSections?.[sIdx];
        const attempt = Math.min(secCfg.attemptQuestions, secCfg.totalQuestions);
        return {
          id: secCfg.id || `short-${sIdx + 1}`,
          questionNumber: startShortQNum + sIdx,
          instructionEn:
            rawSec?.instructionEn?.trim() ||
            `Write short answers to any ${attempt} questions.`,
          instructionUr:
            rawSec?.instructionUr?.trim() ||
            `درج ذیل میں سے کوئی سے ${attempt} سوالات کے مختصر جوابات تحریر کریں۔`,
          attemptCount: attempt,
          marksPerQuestion: secCfg.marksPerQuestion,
          questions: (rawSec?.questions ?? [])
            .slice(0, secCfg.totalQuestions)
            .map((q, qIdx) => ({
              id: `short-${Date.now()}-${sIdx}-${qIdx}`,
              textEn: q.textEn ?? "",
              textUr: q.textUr ?? "",
              chapter: q.chapter ?? "",
              source: q.source === "in-chapter" ? "in-chapter" : "exercise",
              answerKeyEn: q.answerKeyEn ?? "",
              answerKeyUr: q.answerKeyUr ?? "",
            })),
        };
      }
    );

    const isEnglishSubject = /english/i.test(config.subject);
    const translationEnabled = Boolean(
      isEnglishSubject && config.translation?.enabled
    );
    const translationQNum = startShortQNum + shortSections.length;
    const translationAttempt = translationEnabled
      ? Math.min(
          config.translation.attemptPassages,
          config.translation.totalPassages
        )
      : 0;

    const translationPassages: TranslationPassage[] = translationEnabled
      ? (parsed.translationPassages ?? [])
          .slice(0, config.translation.totalPassages)
          .map((p, idx) => ({
            id: `trans-${Date.now()}-${idx}`,
            paragraphEn: p.paragraphEn ?? "",
            urduTranslation: p.urduTranslation ?? "",
            chapter: p.chapter ?? "",
            source: p.source === "exercise" ? "exercise" : "in-chapter",
          }))
      : [];

    const translationSection: TranslationSection | undefined =
      translationEnabled
        ? {
            enabled: true,
            questionNumber: translationQNum,
            instructionEn:
              parsed.translationInstructionEn?.trim() ||
              (config.translation.totalPassages === 1
                ? "Translate the following paragraph into Urdu."
                : `Translate any ${translationAttempt} of the following paragraphs into Urdu.`),
            instructionUr:
              parsed.translationInstructionUr?.trim() ||
              (config.translation.totalPassages === 1
                ? "درج ذیل پیراگراف کا اردو میں ترجمہ کریں۔"
                : `درج ذیل میں سے کوئی سے ${translationAttempt} پیراگراف کا اردو میں ترجمہ کریں۔`),
            attemptCount: translationAttempt,
            marksPerPassage: config.translation.marksPerPassage,
            passages: translationPassages,
          }
        : undefined;

    const startLongQNum =
      startShortQNum + shortSections.length + (translationEnabled ? 1 : 0);
    const longUnitMarks = config.long.hasSubParts
      ? config.long.partAMarks + config.long.partBMarks
      : config.long.marksPerQuestion;
    const longAttempt = Math.min(
      config.long.attemptQuestions,
      config.long.totalQuestions
    );

    const longQuestions: LongQuestion[] = config.long.enabled
      ? (parsed.longQuestions ?? [])
        .slice(0, config.long.totalQuestions)
        .map((q, idx) => ({
          id: `long-${Date.now()}-${idx}`,
          questionNumber: startLongQNum + idx,
          hasSubParts: config.long.hasSubParts,
          partAEn: q.partAEn ?? "",
          partAUr: q.partAUr ?? "",
          partAMarks: config.long.hasSubParts
            ? config.long.partAMarks
            : config.long.marksPerQuestion,
          partBEn: config.long.hasSubParts ? (q.partBEn ?? "") : "",
          partBUr: config.long.hasSubParts ? (q.partBUr ?? "") : "",
          partBMarks: config.long.hasSubParts ? config.long.partBMarks : 0,
          chapter: q.chapter ?? "",
          source: q.source === "in-chapter" ? "in-chapter" : "exercise",
          answerKeyEn: q.answerKeyEn ?? "",
          answerKeyUr: q.answerKeyUr ?? "",
        }))
      : [];

    const isEnglishOrUrdu = /english|urdu/i.test(config.subject);
    const activeBookBItems =
      isEnglishOrUrdu && config.includeBookB
        ? config.bookBItems && config.bookBItems.length > 0
          ? config.bookBItems
          : (config.selectedBookBTopics ?? []).map((topic) => ({
              topic,
              count: 1,
              marks: 5,
            }))
        : [];

    const startBookBQNum = startLongQNum + longQuestions.length;
    const bookBSections: BookBSection[] = activeBookBItems.map(
      (itemCfg, bIdx) => {
        const rawSec = parsed.bookBSections?.[bIdx];
        return {
          id: `bookb-${Date.now()}-${bIdx}`,
          questionNumber: startBookBQNum + bIdx,
          topic: rawSec?.topic?.trim() || itemCfg.topic,
          instructionEn:
            rawSec?.instructionEn?.trim() || `${itemCfg.topic}:`,
          instructionUr:
            rawSec?.instructionUr?.trim() || `${itemCfg.topic}:`,
          marks: itemCfg.marks,
          passageText: rawSec?.passageText?.trim() || "",
          items: (rawSec?.items ?? [])
            .slice(0, Math.max(1, itemCfg.count))
            .map((it, iIdx) => ({
              id: `bookb-item-${Date.now()}-${bIdx}-${iIdx}`,
              textEn: it.textEn ?? "",
              textUr: it.textUr ?? "",
              answerKeyEn: it.answerKeyEn ?? "",
              answerKeyUr: it.answerKeyUr ?? "",
            })),
        };
      }
    );

    const paper: GeneratedPaper = {
      id: `paper-${Date.now()}`,
      createdAt: new Date().toISOString(),
      config,
      totalMarks: marks.totalMarks,
      objectiveMarks: marks.objectiveMarks,
      subjectiveMarks: marks.subjectiveMarks,
      mcqs,
      shortSections,
      translationSection,
      longSection: {
        enabled: config.long.enabled,
        instructionEn:
          parsed.longSectionInstructionEn?.trim() ||
          `Attempt any ${longAttempt} questions from the following.`,
        instructionUr:
          parsed.longSectionInstructionUr?.trim() ||
          `درج ذیل میں سے کوئی سے ${longAttempt} سوالات کے تفصیلی جوابات تحریر کریں۔`,
        attemptCount: longAttempt,
        marksPerQuestion: longUnitMarks,
        questions: longQuestions,
      },
      bookBSections,
    };

    const reqMeta = extractRequestMeta(req);
    await incrementPapersGenerated(authCtx.user.id);
    await recordGeneratedPaperLog({
      user: authCtx.user,
      paper,
      modelUsed: modelName,
    });
    await addActivityLog(
      authCtx.user.id,
      authCtx.user.username,
      "PAPER_GENERATED",
      `${config.board} • ${config.className} ${config.subject} (${marks.totalMarks} marks, ${config.medium}${config.smartSyllabus ? ", ALP" : ""}${config.includeBookB ? ", +Book B" : ""})`,
      reqMeta
    );

    return NextResponse.json({ paper });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to generate exam paper.";
    const status = message.startsWith("MISSING_API_KEY") ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

