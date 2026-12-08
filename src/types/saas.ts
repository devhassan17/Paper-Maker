import { GeneratedPaper } from "./paper";

export type UserRole = "admin" | "partner" | "teacher";

export type PlanTier =
  | "free"
  | "teacher_basic"
  | "teacher_pro"
  | "academy_standard"
  | "academy_enterprise";

export type SubscriptionStatus = "trial" | "active" | "expired" | "suspended";

export type PaymentMethod =
  | "JazzCash"
  | "EasyPaisa"
  | "Bank Transfer"
  | "Cash / Manual";

export type PaymentStatus = "pending" | "approved" | "rejected";

export type PayoutStatus = "pending" | "paid" | "rejected";

export interface SaaSUser {
  id: string;
  username: string;
  email: string;
  fullName: string;
  phone: string;
  schoolName: string;
  role: UserRole;
  passwordHash: string;
  referralCode: string;
  referredByUserId: string | null;
  referredByCode: string | null;
  subscriptionStatus: SubscriptionStatus;
  planTier: PlanTier;
  subscriptionStartsAt: string | null;
  subscriptionEndsAt: string | null;
  papersGenerated: number;
  papersTodayCount: number;
  papersTodayDate: string;
  trialLimitOverride: number | null;
  dailyLimitOverride: number | null;
  referralBalance: number;
  totalReferralEarned: number;
  totalReferralWithdrawn: number;
  notes: string;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface PublicUser extends Omit<SaaSUser, "passwordHash"> {
  effectiveStatus: SubscriptionStatus;
  effectivePlanTier: PlanTier;
  planLabel: string;
  trialLimit: number;
  trialRemaining: number;
  papersToday: number;
  dailyLimit: number;
  dailyRemaining: number;
  hasCustomDesign: boolean;
  canGenerate: boolean;
  limitReason:
    | "ok"
    | "trial_exhausted"
    | "daily_limit_reached"
    | "expired"
    | "suspended";
  daysLeft: number;
  directCommissionPercent: number;
  nestedCommissionPercent: number;
}

export interface PaymentRecord {
  id: string;
  userId: string;
  userName: string;
  userUsername: string;
  userPhone: string;
  planTier: PlanTier;
  amountPkr: number;
  method: PaymentMethod;
  senderAccount: string;
  transactionId: string;
  receiptImage: string;
  note: string;
  status: PaymentStatus;
  referralCommissionPkr: number;
  referrerUserId: string | null;
  referrerName: string;
  nestedReferralCommissionPkr: number;
  nestedReferrerUserId: string | null;
  nestedReferrerName: string;
  adminNote: string;
  createdAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
}

export interface PayoutRecord {
  id: string;
  userId: string;
  userName: string;
  userUsername: string;
  amountPkr: number;
  method: PaymentMethod;
  accountTitle: string;
  accountNumber: string;
  status: PayoutStatus;
  transactionRef: string;
  adminNote: string;
  createdAt: string;
  processedAt: string | null;
}

export interface PortalServicesConfig {
  aiHubEnabled: boolean;
  aiChatbot: boolean;
  aiVoiceCall: boolean;
  aiImageGenerator: boolean;
  aiVoiceNotes: boolean;
  aiStickerGifMaker: boolean;
}

export interface AppSettings {
  accountPricePkr: number;
  teacherProPricePkr: number;
  academyStandardPricePkr: number;
  academyEnterprisePricePkr: number;
  teacherBasicDailyLimit: number;
  teacherProDailyLimit: number;
  academyStandardDailyLimit: number;
  academyEnterpriseDailyLimit: number;
  subscriptionDays: number;
  referralCommissionPercent: number;
  nestedReferralCommissionPercent: number;
  partnerReferralCommissionPercent: number;
  partnerNestedReferralCommissionPercent: number;
  freeTrialPapers: number;
  jazzCashTitle: string;
  jazzCashNumber: string;
  easyPaisaTitle: string;
  easyPaisaNumber: string;
  bankName: string;
  bankTitle: string;
  bankAccountIban: string;
  supportWhatsapp: string;
  announcementBanner: string;
  defaultGeminiModel: string;
  enabledServices: PortalServicesConfig;
  updatedAt: string;
}

export interface ActivityLog {
  id: string;
  actorId: string | null;
  actorUsername: string;
  action: string;
  details: string;
  ipAddress?: string;
  userAgent?: string;
  createdAt: string;
}

export interface LoginLogRecord {
  id: string;
  userId: string | null;
  username: string;
  fullName: string;
  role: string;
  schoolName: string;
  status: "success" | "failed";
  reason: string;
  ipAddress: string;
  userAgent: string;
  createdAt: string;
}

export type SyllabusScopeType = "Full Book" | "Half Book" | "Chapter-wise";

export interface GeneratedPaperLogSummary {
  id: string;
  userId: string;
  username: string;
  fullName: string;
  schoolName: string;
  board: string;
  className: string;
  subject: string;
  medium: string;
  totalMarks: number;
  smartSyllabus: boolean;
  syllabusScope: SyllabusScopeType;
  hasAnswerSheet: boolean;
  includeBookB: boolean;
  selectedChapters: string[];
  modelUsed: string;
  institutionName: string;
  testTitle: string;
  createdAt: string;
}

export interface GeneratedPaperLogFull extends GeneratedPaperLogSummary {
  paperSnapshot: GeneratedPaper;
}

export interface RefereeSummary {
  id: string;
  fullName: string;
  username: string;
  schoolName: string;
  phone: string;
  level: 1 | 2;
  referredViaUsername?: string;
  referredViaName?: string;
  effectiveStatus: SubscriptionStatus;
  papersGenerated: number;
  commissionEarnedFromUser: number;
  paidCount: number;
  createdAt: string;
}

export interface AdminStats {
  totalTeachers: number;
  totalPartners: number;
  activeSubscriptions: number;
  trialUsers: number;
  expiredOrSuspended: number;
  pendingPayments: number;
  pendingPayouts: number;
  grossRevenuePkr: number;
  totalCommissionsPkr: number;
  totalPayoutsPaidPkr: number;
  pendingPayoutsPkr: number;
  netRevenuePkr: number;
  totalPapersGenerated: number;
  storageMode: "postgres" | "local-file";
}

