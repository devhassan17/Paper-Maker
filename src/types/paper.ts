export type Medium = "english" | "urdu" | "bilingual";

export type QuestionSource = "exercise" | "in-chapter" | "both";

export type DifficultyLevel = "easy" | "standard" | "slo-conceptual";

export interface McqConfig {
  enabled: boolean;
  count: number;
  marksPerQuestion: number;
}

export interface ShortSectionConfig {
  id: string;
  totalQuestions: number;
  attemptQuestions: number;
  marksPerQuestion: number;
}

export interface LongConfig {
  enabled: boolean;
  totalQuestions: number;
  attemptQuestions: number;
  marksPerQuestion: number;
  hasSubParts: boolean;
  partAMarks: number;
  partBMarks: number;
}

export interface TranslationConfig {
  enabled: boolean;
  totalPassages: number;
  attemptPassages: number;
  marksPerPassage: number;
}

export interface BookBTopicConfig {
  topic: string;
  count: number;
  marks: number;
  selectedSubTopics?: string[];
}

export interface PaperConfig {
  board: string;
  className: string;
  subject: string;
  selectedChapters: string[];
  customTopics: string;
  includeBookB: boolean;
  selectedBookBTopics: string[];
  bookBItems?: BookBTopicConfig[];
  smartSyllabus: boolean;
  excludedTopics: string;
  medium: Medium;
  questionSource: QuestionSource;
  exercisePercentage: number;
  difficulty: DifficultyLevel;
  institutionName: string;
  institutionSubtitle: string;
  testTitle: string;
  timeAllowed: string;
  date: string;
  showStudentFields: boolean;
  watermarkText: string;
  watermarkLogo?: string;
  watermarkOpacity?: number;
  watermarkSize?: number;
  paperDesignStyle?: "classic" | "academy-modern" | "school-double";
  customFooterNote?: string;
  includeAnswerKey: boolean;
  showSourceTags: boolean;
  mcq: McqConfig;
  shortSections: ShortSectionConfig[];
  translation: TranslationConfig;
  long: LongConfig;
  customInstructions: string;
  model: string;
}

export interface McqQuestion {
  id: string;
  textEn: string;
  textUr: string;
  optionsEn: [string, string, string, string];
  optionsUr: [string, string, string, string];
  correctIndex: number;
  chapter: string;
  source: "exercise" | "in-chapter";
  explanationEn?: string;
  explanationUr?: string;
}

export interface ShortQuestion {
  id: string;
  textEn: string;
  textUr: string;
  chapter: string;
  source: "exercise" | "in-chapter";
  answerKeyEn?: string;
  answerKeyUr?: string;
}

export interface ShortSection {
  id: string;
  questionNumber: number;
  instructionEn: string;
  instructionUr: string;
  attemptCount: number;
  marksPerQuestion: number;
  questions: ShortQuestion[];
}

export interface LongQuestion {
  id: string;
  questionNumber: number;
  hasSubParts: boolean;
  partAEn: string;
  partAUr: string;
  partAMarks: number;
  partBEn?: string;
  partBUr?: string;
  partBMarks?: number;
  chapter: string;
  source: "exercise" | "in-chapter";
  answerKeyEn?: string;
  answerKeyUr?: string;
}

export interface LongSection {
  enabled: boolean;
  instructionEn: string;
  instructionUr: string;
  attemptCount: number;
  marksPerQuestion: number;
  questions: LongQuestion[];
}

export interface TranslationPassage {
  id: string;
  paragraphEn: string;
  urduTranslation: string;
  chapter: string;
  source: "exercise" | "in-chapter";
}

export interface TranslationSection {
  enabled: boolean;
  questionNumber: number;
  instructionEn: string;
  instructionUr: string;
  attemptCount: number;
  marksPerPassage: number;
  passages: TranslationPassage[];
}

export interface BookBQuestionItem {
  id: string;
  textEn: string;
  textUr: string;
  answerKeyEn?: string;
  answerKeyUr?: string;
}

export interface BookBSection {
  id: string;
  questionNumber: number;
  topic: string;
  instructionEn: string;
  instructionUr: string;
  marks: number;
  passageText?: string;
  items: BookBQuestionItem[];
}

export interface GeneratedPaper {
  id: string;
  createdAt: string;
  config: PaperConfig;
  totalMarks: number;
  objectiveMarks: number;
  subjectiveMarks: number;
  mcqs: McqQuestion[];
  shortSections: ShortSection[];
  translationSection?: TranslationSection;
  longSection: LongSection;
  bookBSections?: BookBSection[];
}

export function calculatePaperMarks(config: PaperConfig) {
  const objectiveMarks = config.mcq.enabled
    ? config.mcq.count * config.mcq.marksPerQuestion
    : 0;

  const shortMarks = config.shortSections.reduce(
    (sum, sec) =>
      sum +
      Math.min(sec.attemptQuestions, sec.totalQuestions) * sec.marksPerQuestion,
    0
  );

  const isEnglish = /english/i.test(config.subject);
  const isEnglishOrUrdu = /english|urdu/i.test(config.subject);

  const translationMarks =
    isEnglish && config.translation?.enabled
      ? Math.min(
        config.translation.attemptPassages,
        config.translation.totalPassages
      ) * config.translation.marksPerPassage
      : 0;

  const longUnitMarks = config.long.hasSubParts
    ? config.long.partAMarks + config.long.partBMarks
    : config.long.marksPerQuestion;

  const longMarks = config.long.enabled
    ? Math.min(config.long.attemptQuestions, config.long.totalQuestions) *
    longUnitMarks
    : 0;

  const bookBMarks =
    isEnglishOrUrdu && config.includeBookB
      ? (config.bookBItems ?? []).reduce(
        (sum, item) => sum + Math.max(0, item.marks || 0),
        0
      )
      : 0;

  return {
    objectiveMarks,
    shortMarks,
    translationMarks,
    longMarks,
    bookBMarks,
    subjectiveMarks: shortMarks + translationMarks + longMarks + bookBMarks,
    totalMarks:
      objectiveMarks + shortMarks + translationMarks + longMarks + bookBMarks,
  };
}

