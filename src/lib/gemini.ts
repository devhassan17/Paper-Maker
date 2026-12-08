import { GoogleGenAI, Type } from "@google/genai";
import { getBookBAlpDetails } from "@/data/bookBSyllabus";
import { CURRICULUM } from "@/data/curriculum";
import { BookBTopicConfig, PaperConfig } from "@/types/paper";

export function getSubjectAlpDetails(className: string, subjectName: string) {
  const cls = CURRICULUM.find((c) => c.label === className);
  const subj = cls?.subjects.find((s) => s.name === subjectName);
  return {
    excludedChapters: subj?.alpExcludedChapters ?? [],
    notes: subj?.alpNotes ?? "",
  };
}

export function createGeminiClient(requestApiKey?: string | null) {
  const apiKey = (requestApiKey?.trim() || process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    throw new Error(
      "MISSING_API_KEY: No Gemini API key found. Please set GEMINI_API_KEY in your environment variables (Vercel Settings) or enter your Gemini API key in the API Settings button."
    );
  }
  return new GoogleGenAI({ apiKey });
}

const DEPRECATED_MODELS = new Set([
  "gemini-2.5-flash",
  "gemini-2.5-pro",
  "gemini-2.0-flash",
]);

export async function generateStructuredWithFallback(
  ai: GoogleGenAI,
  preferredModel: string,
  prompt: string,
  responseSchema: Record<string, unknown>,
  temperature = 0.7
) {
  const safePreferred =
    preferredModel && !DEPRECATED_MODELS.has(preferredModel)
      ? preferredModel
      : "gemini-3.5-flash-lite";

  const candidates = Array.from(
    new Set([
      safePreferred,
      "gemini-3.5-flash-lite",
      "gemini-3.5-flash",
      "gemini-flash-lite-latest",
      "gemini-flash-latest",
    ])
  );

  let lastError: unknown = null;
  for (const model of candidates) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema,
          temperature,
        },
      });
      if (response.text) {
        return response.text;
      }
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isRetryable =
        msg.includes("503") ||
        msg.includes("UNAVAILABLE") ||
        msg.includes("429") ||
        msg.includes("404") ||
        msg.includes("NOT_FOUND") ||
        msg.includes("no longer available") ||
        msg.includes("high demand") ||
        msg.includes("overloaded");
      if (!isRetryable) {
        throw err;
      }
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error("Gemini API is temporarily busy. Please try again.");
}

export function buildGeneratePaperPrompt(config: PaperConfig): string {
  const chaptersText =
    config.selectedChapters.length > 0
      ? config.selectedChapters.join("; ")
      : "Full syllabus";

  const topicsText = config.customTopics.trim()
    ? `\nAdditional / Custom Topics Focus: ${config.customTopics.trim()}`
    : "";

  const newSyllabusMandate = `MANDATORY NEW SYLLABUS POLICY (2025–2026 PECTAA / PCTB — NATIONAL CURRICULUM OF PAKISTAN / SNC):
   - You MUST generate questions STRICTLY AND EXCLUSIVELY from the NEW revised 2025–2026 PECTAA / PCTB textbooks (National Curriculum of Pakistan / SNC edition) for ${config.board} ${config.className} ${config.subject}.
   - NEVER use outdated pre-2025 textbook chapters, old removed lessons, or old syllabi (for example: use the new Python/AI/OOP Computer Science books instead of old C/MS Access; use the new 9th/10th/11th/12th Physics, Chemistry, Biology, Math, English, and Urdu chapters listed in the Syllabus Scope above).`;

  const alpDetails = getSubjectAlpDetails(config.className, config.subject);
  const alpSpecificRules = [
    alpDetails.excludedChapters.length > 0
      ? `   - OFFICIALLY EXCLUDED CHAPTERS/UNITS (DO NOT ASK ANYTHING FROM THESE): ${alpDetails.excludedChapters.join("; ")}.`
      : "",
    alpDetails.notes ? `   - OFFICIAL PECTAA ALP GUIDELINE: ${alpDetails.notes}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const smartSyllabusInstruction = config.smartSyllabus
    ? `${newSyllabusMandate}
   SMART SYLLABUS (MANDATORY — PUNJAB GOVT / PECTAA ALP):
   - On top of the new 2025–2026 textbook, strictly follow the latest official Punjab Government / PECTAA Smart Syllabus (Accelerated Learning Program - ALP) for ${config.board} ${config.className} ${config.subject}.
${alpSpecificRules ? `${alpSpecificRules}\n` : ""}   - Generate questions ONLY from INCLUDED Smart Syllabus / ALP topics, retained textbook sections, and included exercise questions; STRICTLY AVOID omitted/deleted topics and excluded exercise questions.
   - Align with the official PECTAA SLO-based paper policy (approx. 50% Knowledge, 35% Conceptual Understanding, 15% Application/Problem-Solving).`
    : `${newSyllabusMandate}\n   Syllabus Mode: Full New 2025–2026 Textbook Syllabus (all topics and exercises from the selected new-edition chapters are allowed).`;

  const excludedTopicsInstruction = config.excludedTopics?.trim()
    ? `\n- STRICTLY EXCLUDE these topics / questions (do NOT ask anything from them): ${config.excludedTopics.trim()}`
    : "";

  const isEnglishOrUrdu = /english|urdu/i.test(config.subject);
  const isUrduSubject = /urdu/i.test(config.subject);

  const activeBookBItems: BookBTopicConfig[] =
    isEnglishOrUrdu && config.includeBookB
      ? config.bookBItems && config.bookBItems.length > 0
        ? config.bookBItems
        : (config.selectedBookBTopics ?? []).map((topic) => ({
          topic,
          count: /comprehension|تفہیم|voice|narration|pair|idiom|tense|verb|translation|واحد|مذکر|متضاد|محاورات|جملوں|قواعد/i.test(
            topic
          )
            ? 5
            : /essay|مضمون/i.test(topic)
              ? 3
              : 1,
          marks: /essay|مضمون/i.test(topic)
            ? 15
            : /comprehension|تفہیم/i.test(topic)
              ? 10
              : /letter|application|خطوط|درخواست/i.test(topic)
                ? 8
                : 5,
        }))
      : [];

  const bookBInstruction = isEnglishOrUrdu
        ? activeBookBItems.length > 0
          ? `\n- BOOK B (${isUrduSubject ? "اردو قواعد و انشاء — Urdu B" : "BISE Lahore English B — Grammar & Composition"} — MANDATORY DEDICATED SECTIONS):
   - You MUST generate a dedicated entry in the "bookBSections" array for EVERY SINGLE selected Book B component listed below (in the exact same order!).
   - Do NOT skip any selected Book B component.`
          : `\n- BOOK B STATUS: EXCLUDED. Return an empty array [] for "bookBSections". Keep all questions strictly from Textbook (Book A) chapters.`
        : "";

  const bookBSpec =
    activeBookBItems.length > 0
      ? activeBookBItems
        .map((item, idx) => {
          const isComp = /comprehension|تفہیم/i.test(item.topic);
          const isUrduComp = isUrduSubject && isComp;
          const isUrduToEnglish =
            /translation.*urdu.*english|urdu.*into.*english/i.test(item.topic);
          const bookBAlp = config.smartSyllabus
            ? getBookBAlpDetails(item.topic, config.className)
            : null;
          const alpExcludeNote =
            bookBAlp && bookBAlp.excludedSubTopics.length > 0
              ? ` DO NOT include ALP-excluded items: [${bookBAlp.excludedSubTopics.join("; ")}].`
              : "";
          const alpGuidance = bookBAlp?.alpNote ? ` (${bookBAlp.alpNote})` : "";
          const subScope =
            item.selectedSubTopics && item.selectedSubTopics.length > 0
              ? ` STRICTLY select/generate ONLY from these specific syllabus items chosen by the teacher: [${item.selectedSubTopics.join("; ")}].`
              : "";
          if (isUrduToEnglish) {
            return `  - Book B Section ${idx + 1} — "${item.topic}" (${item.marks} marks): Put the English instruction (e.g., "Translate the following Urdu sentences/paragraph into English.") in "instructionEn", and generate EXACTLY ${item.count} authentic PTB Urdu sentence(s)/paragraph(s) written STRICTLY in REAL PAKISTANI URDU SCRIPT (اردو رسم الخط — e.g., "وہ روزانہ سکول جاتا ہے۔") inside "textUr" (leave "textEn" empty ""). NEVER write Roman Urdu (like "Woh school jata hai")! Put the accurate English translation in "answerKeyEn". Leave "passageText" empty "".${subScope}${alpExcludeNote}${alpGuidance}`;
          }
          if (isComp) {
            return `  - Book B Section ${idx + 1} — "${item.topic}" (${item.marks} marks): Put a complete, authentic PCTB ${isUrduComp ? "Urdu" : "English"} comprehension passage (80–120 words) inside "passageText", AND generate EXACTLY ${item.count} comprehension questions in "items[]" with their answers in answerKeyEn/answerKeyUr.${subScope}${alpExcludeNote}${alpGuidance}`;
          }
          return `  - Book B Section ${idx + 1} — "${item.topic}" (${item.marks} marks): Generate EXACTLY ${item.count} authentic ${config.board} PCTB ${isUrduSubject ? "Urdu B (قواعد و انشاء)" : "English B (Grammar & Composition)"} item(s)/prompt(s)/sentence(s) inside "items[]", with an authentic board-style instruction in instructionEn/instructionUr, and model answers in answerKeyEn/answerKeyUr. Leave "passageText" empty "".${subScope}${alpExcludeNote}${alpGuidance}`;
        })
        .join("\n")
      : "  - None (return empty array [] for bookBSections).";

  const sourceInstruction =
    config.questionSource === "exercise"
      ? `ALL questions MUST be authentic textbook EXERCISE questions (مشقی سوالات) from the official Punjab Curriculum & Textbook Board (PCTB) / ${config.board} syllabus for ${config.className} ${config.subject}. Label every question source as "exercise".`
      : config.questionSource === "in-chapter"
        ? `ALL questions MUST be IN-CHAPTER / ADDITIONAL conceptual questions (اضافی / اندرونی سوالات) drawn from inside the chapter text, side boxes ("Do you know?", "For your information", "Mini Exercise", definitions, derivations, examples, formulas) rather than end-of-chapter exercises. Label every question source as "in-chapter".`
        : `Generate a balanced mix of textbook EXERCISE questions (~${config.exercisePercentage}%) and IN-CHAPTER / ADDITIONAL questions (~${100 - config.exercisePercentage}%) drawn from inside the chapter text, definitions, examples, and side boxes. Accurately tag each question's "source" field as either "exercise" or "in-chapter".`;

  const mediumInstruction =
    config.medium === "english"
      ? `Medium: ENGLISH MEDIUM ONLY. Populate all "*En" fields with crisp, clear academic English matching ${config.board} exam papers. Leave "*Ur" fields as empty strings "".`
      : config.medium === "urdu"
        ? `Medium: URDU MEDIUM ONLY. Populate all "*Ur" fields with natural, accurate, textbook-standard Pakistani academic Urdu (matching official PCTB Urdu-medium textbooks, e.g., فزکس، کیمسٹری، بائیولوجی، ریاضی). Use proper Urdu script (Nastaliq-friendly phrasing, accurate Urdu scientific terminology). Leave "*En" fields as empty strings "".`
        : `Medium: BILINGUAL (ENGLISH + URDU) — authentic BISE Lahore dual-medium exam paper format! Populate BOTH "*En" AND "*Ur" fields for every single MCQ, option, short question, long question, and section instruction. The Urdu translation MUST accurately match the English question and use standard PCTB Urdu textbook terminology.`;

  const difficultyInstruction =
    config.difficulty === "easy"
      ? "Difficulty: Easy / Foundational — straightforward recall, direct definitions, basic formulas."
      : config.difficulty === "slo-conceptual"
        ? "Difficulty: SLO-Based / Conceptual (Latest BISE Punjab SLO Exam Policy) — emphasize analytical understanding, application, reasoning, real-world scenarios, and numerical/problem-solving rather than rote memorization."
        : "Difficulty: Standard Board Examination Level — authentic past-paper style matching BISE Lahore annual exam standards.";

  const shortBlocksSpec = config.shortSections
    .map(
      (sec, idx) =>
        `  - Short Question Block ${idx + 1} (Q.${idx + 2}): Generate EXACTLY ${sec.totalQuestions} distinct short questions (student attempts any ${sec.attemptQuestions}, ${sec.marksPerQuestion} marks each).`
    )
    .join("\n");

  const longSpec = config.long.enabled
    ? config.long.hasSubParts
      ? `Generate EXACTLY ${config.long.totalQuestions} long questions (student attempts any ${config.long.attemptQuestions}). EACH long question MUST have TWO parts: Part (a) worth ${config.long.partAMarks} marks (theory/derivation/explanation) and Part (b) worth ${config.long.partBMarks} marks (numerical problem, application, equation, or related sub-topic — just like real BISE Lahore papers!).`
      : `Generate EXACTLY ${config.long.totalQuestions} long questions (student attempts any ${config.long.attemptQuestions}), each worth ${config.long.marksPerQuestion} marks as a single comprehensive essay/long question (populate partAEn/partAUr and leave partBEn/partBUr empty).`
    : "Long Questions section is DISABLED. Return an empty array [] for longQuestions.";

  const mcqSpec = config.mcq.enabled
    ? `Generate EXACTLY ${config.mcq.count} Multiple Choice Questions (${config.mcq.marksPerQuestion} mark each), each with 4 options (A, B, C, D) and correctIndex (0 for A, 1 for B, 2 for C, 3 for D).`
    : "MCQs section is DISABLED. Return an empty array [] for mcqs.";

  const isEnglishSubject = /english/i.test(config.subject);
  const translationSpec =
    isEnglishSubject && config.translation?.enabled
      ? `Generate EXACTLY ${config.translation.totalPassages} authentic English textbook paragraph(s) (each 3–5 sentences long, taken faithfully from the selected textbook chapters of ${config.className} ${config.board} English) for students to translate into Urdu (student attempts any ${Math.min(config.translation.attemptPassages, config.translation.totalPassages)}, ${config.translation.marksPerPassage} marks each). Put the English passage in "paragraphEn" and an accurate, natural Pakistani textbook Urdu translation in "urduTranslation" (for the teacher's Answer Key).`
      : "Translation (English to Urdu) section is DISABLED. Return an empty array [] for translationPassages.";

  const answerKeyInstruction = config.includeAnswerKey
    ? "Include concise, accurate marking-scheme answers in answerKeyEn/answerKeyUr for short and long questions, and brief explanationEn/explanationUr for MCQs."
    : "Keep explanationEn/explanationUr and answerKeyEn/answerKeyUr brief or empty strings to stay concise.";

  return `You are an expert Senior Paper Setter for ${config.board} (Punjab Curriculum & Textbook Board - PCTB, Pakistan).

Create a complete, authentic, error-free examination paper with the exact specifications below:

- Board: ${config.board}
- Class: ${config.className}
- Subject: ${config.subject}
- Chapters / Syllabus Scope: ${chaptersText}${topicsText}
- ${smartSyllabusInstruction}${excludedTopicsInstruction}${bookBInstruction}
- ${mediumInstruction}
- ${sourceInstruction}
- ${difficultyInstruction}
${config.customInstructions.trim() ? `- Special Teacher Instructions: ${config.customInstructions.trim()}` : ""}

SECTION REQUIREMENTS (FOLLOW EXACT COUNTS):
1. Objective Part (MCQs):
   ${mcqSpec}

2. Subjective Part-I (Short Questions):
${shortBlocksSpec || "  - None (return empty array [])"}

3. Translation Section (English to Urdu — Textbook Paragraphs):
   ${translationSpec}

4. Subjective Part-II (Long / Detailed Questions):
   ${longSpec}

5. Book B — Grammar & Composition (English B / Urdu B Dedicated Sections — MUST POPULATE "bookBSections"):
${bookBSpec}

6. Answer Key & Accuracy:
   ${answerKeyInstruction}
   - Ensure NO duplicate questions across MCQs, Short Questions, and Long Questions.
   - Spread questions evenly across the selected chapters and include the exact chapter short label (e.g. "Ch 1", "Unit 2") in each question's "chapter" field.
   - Use clean Unicode symbols for math/science formulas (e.g. x², m/s², √, θ, °C, →, H₂SO₄, ×, ÷, ±, ≤, ≥, π) rather than raw LaTeX backslashes, so the paper renders cleanly in print and PDF.
   - For Urdu questions AND any Urdu-to-English translation sentences/paragraphs (even inside an English-medium paper), ALWAYS write authentic Pakistani Urdu script (اردو رسم الخط). NEVER write Roman Urdu (Urdu words in English/Latin letters such as "Woh school jata hai" or "Iss sawal ka jawab dain") anywhere in the paper!

Return strictly valid JSON matching the requested schema.`;
}

export const PAPER_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    mcqs: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          textEn: { type: Type.STRING },
          textUr: { type: Type.STRING },
          optionsEn: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          optionsUr: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          correctIndex: { type: Type.INTEGER },
          chapter: { type: Type.STRING },
          source: { type: Type.STRING, enum: ["exercise", "in-chapter"] },
          explanationEn: { type: Type.STRING },
          explanationUr: { type: Type.STRING },
        },
        required: [
          "textEn",
          "textUr",
          "optionsEn",
          "optionsUr",
          "correctIndex",
          "chapter",
          "source",
        ],
      },
    },
    shortSections: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          instructionEn: { type: Type.STRING },
          instructionUr: { type: Type.STRING },
          questions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                textEn: { type: Type.STRING },
                textUr: { type: Type.STRING },
                chapter: { type: Type.STRING },
                source: { type: Type.STRING, enum: ["exercise", "in-chapter"] },
                answerKeyEn: { type: Type.STRING },
                answerKeyUr: { type: Type.STRING },
              },
              required: ["textEn", "textUr", "chapter", "source"],
            },
          },
        },
        required: ["instructionEn", "instructionUr", "questions"],
      },
    },
    translationInstructionEn: { type: Type.STRING },
    translationInstructionUr: { type: Type.STRING },
    translationPassages: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          paragraphEn: { type: Type.STRING },
          urduTranslation: { type: Type.STRING },
          chapter: { type: Type.STRING },
          source: { type: Type.STRING, enum: ["exercise", "in-chapter"] },
        },
        required: ["paragraphEn", "urduTranslation", "chapter", "source"],
      },
    },
    longSectionInstructionEn: { type: Type.STRING },
    longSectionInstructionUr: { type: Type.STRING },
    longQuestions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          partAEn: { type: Type.STRING },
          partAUr: { type: Type.STRING },
          partBEn: { type: Type.STRING },
          partBUr: { type: Type.STRING },
          chapter: { type: Type.STRING },
          source: { type: Type.STRING, enum: ["exercise", "in-chapter"] },
          answerKeyEn: { type: Type.STRING },
          answerKeyUr: { type: Type.STRING },
        },
        required: ["partAEn", "partAUr", "chapter", "source"],
      },
    },
    bookBSections: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          topic: { type: Type.STRING },
          instructionEn: { type: Type.STRING },
          instructionUr: { type: Type.STRING },
          passageText: { type: Type.STRING },
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                textEn: { type: Type.STRING },
                textUr: { type: Type.STRING },
                answerKeyEn: { type: Type.STRING },
                answerKeyUr: { type: Type.STRING },
              },
              required: ["textEn", "textUr"],
            },
          },
        },
        required: ["topic", "instructionEn", "instructionUr", "items"],
      },
    },
  },
  required: ["mcqs", "shortSections", "longQuestions", "bookBSections"],
};

export const SINGLE_MCQ_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    textEn: { type: Type.STRING },
    textUr: { type: Type.STRING },
    optionsEn: { type: Type.ARRAY, items: { type: Type.STRING } },
    optionsUr: { type: Type.ARRAY, items: { type: Type.STRING } },
    correctIndex: { type: Type.INTEGER },
    chapter: { type: Type.STRING },
    source: { type: Type.STRING, enum: ["exercise", "in-chapter"] },
    explanationEn: { type: Type.STRING },
    explanationUr: { type: Type.STRING },
  },
  required: [
    "textEn",
    "textUr",
    "optionsEn",
    "optionsUr",
    "correctIndex",
    "chapter",
    "source",
  ],
};

export const SINGLE_SHORT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    textEn: { type: Type.STRING },
    textUr: { type: Type.STRING },
    chapter: { type: Type.STRING },
    source: { type: Type.STRING, enum: ["exercise", "in-chapter"] },
    answerKeyEn: { type: Type.STRING },
    answerKeyUr: { type: Type.STRING },
  },
  required: ["textEn", "textUr", "chapter", "source"],
};

export const SINGLE_LONG_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    partAEn: { type: Type.STRING },
    partAUr: { type: Type.STRING },
    partBEn: { type: Type.STRING },
    partBUr: { type: Type.STRING },
    chapter: { type: Type.STRING },
    source: { type: Type.STRING, enum: ["exercise", "in-chapter"] },
    answerKeyEn: { type: Type.STRING },
    answerKeyUr: { type: Type.STRING },
  },
  required: ["partAEn", "partAUr", "chapter", "source"],
};

export const SINGLE_TRANSLATION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    paragraphEn: { type: Type.STRING },
    urduTranslation: { type: Type.STRING },
    chapter: { type: Type.STRING },
    source: { type: Type.STRING, enum: ["exercise", "in-chapter"] },
  },
  required: ["paragraphEn", "urduTranslation", "chapter", "source"],
};

export const SINGLE_BOOK_B_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    topic: { type: Type.STRING },
    instructionEn: { type: Type.STRING },
    instructionUr: { type: Type.STRING },
    passageText: { type: Type.STRING },
    items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          textEn: { type: Type.STRING },
          textUr: { type: Type.STRING },
          answerKeyEn: { type: Type.STRING },
          answerKeyUr: { type: Type.STRING },
        },
        required: ["textEn", "textUr"],
      },
    },
  },
  required: ["topic", "instructionEn", "instructionUr", "items"],
};

