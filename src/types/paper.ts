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

export interface PaperConfig {
  board: string;
  className: string;
  subject: string;
  selectedChapters: string[];
  customTopics: string;
  includeBookB: boolean;
  selectedBookBTopics: string[];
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
  includeAnswerKey: boolean;
  showSourceTags: boolean;
  mcq: McqConfig;
  shortSections: ShortSectionConfig[];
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

export interface GeneratedPaper {
  id: string;
  createdAt: string;
  config: PaperConfig;
  totalMarks: number;
  objectiveMarks: number;
  subjectiveMarks: number;
  mcqs: McqQuestion[];
  shortSections: ShortSection[];
  longSection: LongSection;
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

  const longUnitMarks = config.long.hasSubParts
    ? config.long.partAMarks + config.long.partBMarks
    : config.long.marksPerQuestion;

  const longMarks = config.long.enabled
    ? Math.min(config.long.attemptQuestions, config.long.totalQuestions) *
      longUnitMarks
    : 0;

  return {
    objectiveMarks,
    shortMarks,
    longMarks,
    subjectiveMarks: shortMarks + longMarks,
    totalMarks: objectiveMarks + shortMarks + longMarks,
  };
}

