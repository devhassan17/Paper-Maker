import { NextRequest, NextResponse } from "next/server";
import { getBookBAlpDetails } from "@/data/bookBSyllabus";
import { addActivityLog } from "@/lib/db";
import {
  createGeminiClient,
  generateStructuredWithFallback,
  getSubjectAlpDetails,
  SINGLE_BOOK_B_SCHEMA,
  SINGLE_LONG_SCHEMA,
  SINGLE_MCQ_SCHEMA,
  SINGLE_SHORT_SCHEMA,
  SINGLE_TRANSLATION_SCHEMA,
} from "@/lib/gemini";
import { extractRequestMeta } from "@/lib/requestMeta";
import { getAuthenticatedContext } from "@/lib/session";
import { BookBTopicConfig, PaperConfig } from "@/types/paper";

export const maxDuration = 30;

interface RegenerateBody {
  kind: "mcq" | "short" | "long" | "translation" | "bookB";
  config: PaperConfig;
  existingQuestions: string[];
  preferredSource?: "exercise" | "in-chapter" | "both";
  bookBItem?: BookBTopicConfig;
}

export async function POST(req: NextRequest) {
  try {
    const authCtx = await getAuthenticatedContext();
    if (!authCtx) {
      return NextResponse.json(
        { error: "Please sign in to regenerate questions.", code: "AUTH_REQUIRED" },
        { status: 401 }
      );
    }

    if (!authCtx.publicUser.canGenerate) {
      const reason = authCtx.publicUser.limitReason;
      return NextResponse.json(
        {
          error:
            reason === "daily_limit_reached"
              ? `Daily paper limit reached (${authCtx.publicUser.papersToday}/${authCtx.publicUser.dailyLimit} today). Resets at midnight PKT or upgrade to a higher daily limit plan.`
              : `Please upgrade to a Teacher (Rs. ${authCtx.settings.accountPricePkr.toLocaleString()}/mo) or Academy (Rs. ${authCtx.settings.academyStandardPricePkr.toLocaleString()}/mo) plan to continue generating AI questions.`,
          code: reason === "daily_limit_reached" ? "DAILY_LIMIT_REACHED" : "UPGRADE_REQUIRED",
        },
        { status: reason === "daily_limit_reached" ? 429 : 402 }
      );
    }

    const body = (await req.json()) as RegenerateBody;
    const { kind, config, existingQuestions = [], preferredSource, bookBItem } = body;

    const userKey =
      authCtx.user.role === "admin" ? req.headers.get("x-gemini-api-key") : null;
    const ai = createGeminiClient(userKey);
    const modelName =
      (authCtx.user.role === "admin" ? config.model : "") ||
      authCtx.settings.defaultGeminiModel ||
      "gemini-3.5-flash-lite";

    const chaptersText =
      config.selectedChapters.length > 0
        ? config.selectedChapters.join("; ")
        : "Full syllabus";

    const sourceRule =
      (preferredSource || config.questionSource) === "exercise"
        ? 'Must be a textbook EXERCISE question (source: "exercise").'
        : (preferredSource || config.questionSource) === "in-chapter"
          ? 'Must be an IN-CHAPTER / ADDITIONAL question (source: "in-chapter").'
          : 'Can be either "exercise" or "in-chapter".';

    const mediumRule =
      config.medium === "english"
        ? "English medium only (leave Urdu fields empty)."
        : config.medium === "urdu"
          ? "Urdu medium only in proper Pakistani textbook Urdu (leave English fields empty)."
          : "Bilingual: populate BOTH English and accurate PCTB Urdu textbook translation.";

    const avoidBlock =
      existingQuestions.length > 0
        ? `DO NOT repeat any of these existing questions:\n- ${existingQuestions.slice(0, 20).join("\n- ")}`
        : "";

    let schema;
    let taskDescription;

    if (kind === "mcq") {
      schema = SINGLE_MCQ_SCHEMA;
      taskDescription =
        "Generate 1 brand-new Multiple Choice Question with 4 options and correctIndex (0-3).";
    } else if (kind === "short") {
      schema = SINGLE_SHORT_SCHEMA;
      taskDescription =
        "Generate 1 brand-new Short Question suitable for a 2-mark board answer.";
    } else if (kind === "translation") {
      schema = SINGLE_TRANSLATION_SCHEMA;
      taskDescription =
        "Generate 1 brand-new authentic English textbook paragraph (3-5 sentences from one of the selected chapters of PCTB English) for English-to-Urdu translation in 'paragraphEn', along with its accurate Pakistani Urdu translation in 'urduTranslation'.";
    } else if (kind === "bookB") {
      schema = SINGLE_BOOK_B_SCHEMA;
      const topicName = bookBItem?.topic || "Grammar & Composition";
      const count = bookBItem?.count || 1;
      const isComp = /comprehension|تفہیم/i.test(topicName);
      const isUrduToEnglish =
        /translation.*urdu.*english|urdu.*into.*english/i.test(topicName);
      const bookBAlp = config.smartSyllabus
        ? getBookBAlpDetails(topicName, config.className)
        : null;
      const alpExclude =
        bookBAlp && bookBAlp.excludedSubTopics.length > 0
          ? ` DO NOT use ALP-excluded items: [${bookBAlp.excludedSubTopics.join("; ")}].`
          : "";
      const subScope =
        bookBItem?.selectedSubTopics && bookBItem.selectedSubTopics.length > 0
          ? ` STRICTLY use ONLY these selected syllabus items: [${bookBItem.selectedSubTopics.join("; ")}].`
          : "";
      taskDescription = isUrduToEnglish
        ? `Generate a brand-new "${topicName}" block with English instruction in 'instructionEn' and EXACTLY ${count} authentic PTB Urdu sentence(s)/paragraph(s) written STRICTLY in REAL URDU NASTALIQ SCRIPT (اردو رسم الخط — NEVER Roman Urdu!) inside 'textUr' (leave 'textEn' empty), with English translation in 'answerKeyEn'. Leave 'passageText' empty.${subScope}${alpExclude}`
        : isComp
          ? `Generate 1 brand-new authentic PCTB comprehension passage (80-120 words) in 'passageText' and EXACTLY ${count} comprehension questions in 'items[]' with answers for "${topicName}".${subScope}${alpExclude}`
          : `Generate a brand-new Book B (${config.board}) "${topicName}" question block with EXACTLY ${count} authentic item(s) in 'items[]', clear instructionEn/instructionUr, and model answers in answerKeyEn/answerKeyUr. Leave 'passageText' empty.${subScope}${alpExclude}`;
    } else {
      schema = SINGLE_LONG_SCHEMA;
      taskDescription = config.long.hasSubParts
        ? `Generate 1 brand-new Long Question with Part (a) (${config.long.partAMarks} marks theory) and Part (b) (${config.long.partBMarks} marks numerical/sub-part).`
        : `Generate 1 brand-new single-part Long Question (${config.long.marksPerQuestion} marks). Leave partBEn and partBUr empty.`;
    }

    const newSyllabusRule = `MANDATORY NEW SYLLABUS ONLY: Strictly use the NEW revised 2025–2026 PECTAA / PCTB (National Curriculum of Pakistan / SNC) textbook for ${config.board} ${config.className} ${config.subject}. NEVER pull questions from pre-2025 outdated textbooks or removed chapters.`;

    const alpDetails = getSubjectAlpDetails(config.className, config.subject);
    const alpExtra =
      config.smartSyllabus &&
      (alpDetails.excludedChapters.length > 0 || alpDetails.notes)
        ? `\nOFFICIALLY EXCLUDED UNDER PECTAA ALP: ${alpDetails.excludedChapters.join("; ")}${alpDetails.notes ? ` | ${alpDetails.notes}` : ""}`
        : "";

    const smartSyllabusRule = config.smartSyllabus
      ? `${newSyllabusRule}\nMANDATORY SMART SYLLABUS (Punjab Govt / PECTAA ALP): Follow the latest official ${config.board} Smart Syllabus / Accelerated Learning Program (ALP). Ask ONLY from included Smart Syllabus topics and retained exercises; DO NOT pick any omitted/excluded topic or deleted exercise question.${alpExtra}`
      : `${newSyllabusRule}\nFull new-edition textbook syllabus applies.`;

    const excludedRule = config.excludedTopics?.trim()
      ? `\nSTRICTLY EXCLUDE these topics/questions: ${config.excludedTopics.trim()}`
      : "";

    const bookBRule = /english|urdu/i.test(config.subject)
      ? config.includeBookB
        ? `\nBOOK B INCLUDED: You may also draw from official ${config.board} ${/urdu/i.test(config.subject)
          ? "Urdu B (قواعد و انشاء)"
          : "English B (Grammar & Composition)"
        } topics: ${config.selectedBookBTopics?.join(", ") || "Grammar & Composition"}.`
        : "\nBOOK B EXCLUDED: Stick strictly to Book A (Textbook) chapters only."
      : "";

    const prompt = `You are a ${config.board} Paper Setter for ${config.className} ${config.subject}.
Syllabus: ${chaptersText}${config.customTopics ? ` | Extra topics: ${config.customTopics}` : ""}
${smartSyllabusRule}${excludedRule}${bookBRule}
${mediumRule}
${sourceRule}
Difficulty: ${config.difficulty}
${taskDescription}
Use clean Unicode for math/science symbols (no raw LaTeX backslashes).
${avoidBlock}`;

    const rawText = await generateStructuredWithFallback(
      ai,
      modelName,
      prompt,
      schema,
      0.85
    );
    if (!rawText) {
      return NextResponse.json(
        { error: "Empty response from Gemini." },
        { status: 502 }
      );
    }

    const question = JSON.parse(rawText);
    await addActivityLog(
      authCtx.user.id,
      authCtx.user.username,
      "QUESTION_REGENERATED",
      `Regenerated ${kind.toUpperCase()} for ${config.className} ${config.subject}`,
      extractRequestMeta(req)
    );
    return NextResponse.json({ question });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to regenerate question.";
    const status = message.startsWith("MISSING_API_KEY") ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

