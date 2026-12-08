export type UserRole = "admin" | "teacher";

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
  subscriptionStartsAt: string | null;
  subscriptionEndsAt: string | null;
  papersGenerated: number;
  trialLimitOverride: number | null;
  referralBalance: number;
  totalReferralEarned: number;
  totalReferralWithdrawn: number;
  notes: string;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface PublicUser extends Omit<SaaSUser, "passwordHash"> {
  effectiveStatus: SubscriptionStatus;
  trialLimit: number;
  trialRemaining: number;
  canGenerate: boolean;
  daysLeft: number;
}

export interface PaymentRecord {
  id: string;
  userId: string;
  userName: string;
  userUsername: string;
  userPhone: string;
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

export interface AppSettings {
  accountPricePkr: number;
  subscriptionDays: number;
  referralCommissionPercent: number;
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
  updatedAt: string;
}

export interface ActivityLog {
  id: string;
  actorId: string | null;
  actorUsername: string;
  action: string;
  details: string;
  createdAt: string;
}

export interface RefereeSummary {
  id: string;
  fullName: string;
  username: string;
  schoolName: string;
  phone: string;
  effectiveStatus: SubscriptionStatus;
  papersGenerated: number;
  commissionEarnedFromUser: number;
  paidCount: number;
  createdAt: string;
}

export interface AdminStats {
  totalTeachers: number;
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

