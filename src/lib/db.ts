import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { Pool } from "pg";
import { CURRICULUM } from "@/data/curriculum";
import { GeneratedPaper } from "@/types/paper";
import {
  ActivityLog,
  AdminStats,
  AppSettings,
  GeneratedPaperLogFull,
  GeneratedPaperLogSummary,
  LoginLogRecord,
  PaymentMethod,
  PaymentRecord,
  PayoutRecord,
  PlanTier,
  PortalServicesConfig,
  PublicUser,
  RefereeSummary,
  SaaSUser,
  SubscriptionStatus,
  SyllabusScopeType,
  UserRole,
} from "@/types/saas";
import {
  generateReferralCodeFromName,
  hashPassword,
  toPublicUser,
} from "./auth";
import { getPakistanDateString, getPlanByTier } from "./plans";

interface LocalDbSchema {
  users: SaaSUser[];
  payments: PaymentRecord[];
  payouts: PayoutRecord[];
  settings: AppSettings;
  logs: ActivityLog[];
  loginLogs: LoginLogRecord[];
  paperLogs: GeneratedPaperLogFull[];
}

export const DEFAULT_PORTAL_SERVICES: PortalServicesConfig = {
  aiHubEnabled: true,
  aiChatbot: true,
  aiVoiceCall: true,
  aiImageGenerator: true,
  aiVoiceNotes: true,
  aiStickerGifMaker: true,
};

const DEFAULT_SETTINGS: AppSettings = {
  accountPricePkr: 1500,
  teacherProPricePkr: 3500,
  academyStandardPricePkr: 7500,
  academyEnterprisePricePkr: 15000,
  teacherBasicDailyLimit: 3,
  teacherProDailyLimit: 6,
  academyStandardDailyLimit: 10,
  academyEnterpriseDailyLimit: 25,
  subscriptionDays: 30,
  referralCommissionPercent: 30,
  nestedReferralCommissionPercent: 5,
  partnerReferralCommissionPercent: 50,
  partnerNestedReferralCommissionPercent: 10,
  freeTrialPapers: 3,
  jazzCashTitle: "BISE Paper Maker (Update in Admin Settings)",
  jazzCashNumber: "0300-0000000",
  easyPaisaTitle: "BISE Paper Maker (Update in Admin Settings)",
  easyPaisaNumber: "0345-0000000",
  bankName: "Meezan Bank / HBL (Optional)",
  bankTitle: "Update in Admin Settings",
  bankAccountIban: "PK00MEZN0000000000000000",
  supportWhatsapp: "0300-0000000",
  announcementBanner: "",
  defaultGeminiModel: "gemini-3.5-flash-lite",
  enabledServices: { ...DEFAULT_PORTAL_SERVICES },
  updatedAt: new Date().toISOString(),
};

function mergeSettings(raw?: Partial<AppSettings>): AppSettings {
  return {
    ...DEFAULT_SETTINGS,
    ...(raw || {}),
    enabledServices: {
      ...DEFAULT_PORTAL_SERVICES,
      ...(raw?.enabledServices || {}),
    },
  };
}

function getPgUrl(): string {
  return (
    process.env.DATABASE_URL?.trim() ||
    process.env.POSTGRES_URL?.trim() ||
    process.env.POSTGRES_PRISMA_URL?.trim() ||
    process.env.POSTGRES_URL_NON_POOLING?.trim() ||
    process.env.NEON_DATABASE_URL?.trim() ||
    process.env.SUPABASE_DB_URL?.trim() ||
    ""
  );
}

export function getStorageMode(): "postgres" | "local-file" {
  return getPgUrl() ? "postgres" : "local-file";
}

function getPredefinedAdminCredentials() {
  const username = (process.env.ADMIN_USERNAME?.trim() || "admin").toLowerCase();
  const password = process.env.ADMIN_PASSWORD?.trim() || "Admin@12345";
  return { username, password };
}

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(8).toString("hex")}`;
}

// ============================================================================
// POSTGRES POOL & AUTO-MIGRATION
// ============================================================================
const globalForDb = globalThis as unknown as {
  pgPool?: Pool;
  pgReadyPromise?: Promise<void>;
  localMutex?: Promise<void>;
};

function getPool(): Pool {
  if (!globalForDb.pgPool) {
    const connectionString = getPgUrl();
    const isLocalhost =
      connectionString.includes("localhost") ||
      connectionString.includes("127.0.0.1");
    globalForDb.pgPool = new Pool({
      connectionString,
      ssl: isLocalhost ? undefined : { rejectUnauthorized: false },
      max: 5,
    });
  }
  return globalForDb.pgPool;
}

async function ensurePgReady(): Promise<void> {
  if (globalForDb.pgReadyPromise) return globalForDb.pgReadyPromise;

  globalForDb.pgReadyPromise = (async () => {
    const pool = getPool();
    await pool.query(`
      CREATE TABLE IF NOT EXISTS saas_users (
        id TEXT PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        email TEXT NOT NULL DEFAULT '',
        full_name TEXT NOT NULL,
        phone TEXT NOT NULL DEFAULT '',
        school_name TEXT NOT NULL DEFAULT '',
        role TEXT NOT NULL DEFAULT 'teacher',
        password_hash TEXT NOT NULL,
        referral_code TEXT UNIQUE NOT NULL,
        referred_by_user_id TEXT,
        referred_by_code TEXT,
        subscription_status TEXT NOT NULL DEFAULT 'trial',
        plan_tier TEXT NOT NULL DEFAULT 'free',
        subscription_starts_at TEXT,
        subscription_ends_at TEXT,
        papers_generated INTEGER NOT NULL DEFAULT 0,
        papers_today_count INTEGER NOT NULL DEFAULT 0,
        papers_today_date TEXT NOT NULL DEFAULT '',
        trial_limit_override INTEGER,
        daily_limit_override INTEGER,
        referral_balance INTEGER NOT NULL DEFAULT 0,
        total_referral_earned INTEGER NOT NULL DEFAULT 0,
        total_referral_withdrawn INTEGER NOT NULL DEFAULT 0,
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        last_login_at TEXT
      );

      ALTER TABLE saas_users ADD COLUMN IF NOT EXISTS plan_tier TEXT NOT NULL DEFAULT 'free';
      ALTER TABLE saas_users ADD COLUMN IF NOT EXISTS papers_today_count INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE saas_users ADD COLUMN IF NOT EXISTS papers_today_date TEXT NOT NULL DEFAULT '';
      ALTER TABLE saas_users ADD COLUMN IF NOT EXISTS daily_limit_override INTEGER;

      CREATE TABLE IF NOT EXISTS saas_payments (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        user_name TEXT NOT NULL,
        user_username TEXT NOT NULL,
        user_phone TEXT NOT NULL DEFAULT '',
        plan_tier TEXT NOT NULL DEFAULT 'teacher_basic',
        amount_pkr INTEGER NOT NULL,
        method TEXT NOT NULL,
        sender_account TEXT NOT NULL DEFAULT '',
        transaction_id TEXT NOT NULL,
        receipt_image TEXT NOT NULL DEFAULT '',
        note TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'pending',
        referral_commission_pkr INTEGER NOT NULL DEFAULT 0,
        referrer_user_id TEXT,
        referrer_name TEXT NOT NULL DEFAULT '',
        nested_referral_commission_pkr INTEGER NOT NULL DEFAULT 0,
        nested_referrer_user_id TEXT,
        nested_referrer_name TEXT NOT NULL DEFAULT '',
        admin_note TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        reviewed_at TEXT,
        reviewed_by TEXT
      );

      ALTER TABLE saas_payments ADD COLUMN IF NOT EXISTS plan_tier TEXT NOT NULL DEFAULT 'teacher_basic';
      ALTER TABLE saas_payments ADD COLUMN IF NOT EXISTS nested_referral_commission_pkr INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE saas_payments ADD COLUMN IF NOT EXISTS nested_referrer_user_id TEXT;
      ALTER TABLE saas_payments ADD COLUMN IF NOT EXISTS nested_referrer_name TEXT NOT NULL DEFAULT '';

      CREATE TABLE IF NOT EXISTS saas_payouts (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        user_name TEXT NOT NULL,
        user_username TEXT NOT NULL,
        amount_pkr INTEGER NOT NULL,
        method TEXT NOT NULL,
        account_title TEXT NOT NULL,
        account_number TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        transaction_ref TEXT NOT NULL DEFAULT '',
        admin_note TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        processed_at TEXT
      );

      CREATE TABLE IF NOT EXISTS saas_settings (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        data JSONB NOT NULL
      );

      CREATE TABLE IF NOT EXISTS saas_logs (
        id TEXT PRIMARY KEY,
        actor_id TEXT,
        actor_username TEXT NOT NULL,
        action TEXT NOT NULL,
        details TEXT NOT NULL DEFAULT '',
        ip_address TEXT NOT NULL DEFAULT '',
        user_agent TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      );

      ALTER TABLE saas_logs ADD COLUMN IF NOT EXISTS ip_address TEXT NOT NULL DEFAULT '';
      ALTER TABLE saas_logs ADD COLUMN IF NOT EXISTS user_agent TEXT NOT NULL DEFAULT '';

      CREATE TABLE IF NOT EXISTS saas_login_logs (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        username TEXT NOT NULL,
        full_name TEXT NOT NULL DEFAULT '',
        role TEXT NOT NULL DEFAULT 'teacher',
        school_name TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'success',
        reason TEXT NOT NULL DEFAULT '',
        ip_address TEXT NOT NULL DEFAULT '',
        user_agent TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS saas_paper_logs (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        username TEXT NOT NULL,
        full_name TEXT NOT NULL DEFAULT '',
        school_name TEXT NOT NULL DEFAULT '',
        board TEXT NOT NULL DEFAULT '',
        class_name TEXT NOT NULL DEFAULT '',
        subject TEXT NOT NULL DEFAULT '',
        medium TEXT NOT NULL DEFAULT '',
        total_marks INTEGER NOT NULL DEFAULT 0,
        smart_syllabus BOOLEAN NOT NULL DEFAULT true,
        syllabus_scope TEXT NOT NULL DEFAULT 'Chapter-wise',
        has_answer_sheet BOOLEAN NOT NULL DEFAULT true,
        include_book_b BOOLEAN NOT NULL DEFAULT false,
        selected_chapters JSONB NOT NULL DEFAULT '[]'::jsonb,
        model_used TEXT NOT NULL DEFAULT '',
        institution_name TEXT NOT NULL DEFAULT '',
        test_title TEXT NOT NULL DEFAULT '',
        paper_snapshot JSONB NOT NULL,
        created_at TEXT NOT NULL
      );

      ALTER TABLE saas_paper_logs ADD COLUMN IF NOT EXISTS syllabus_scope TEXT NOT NULL DEFAULT 'Chapter-wise';
      ALTER TABLE saas_paper_logs ADD COLUMN IF NOT EXISTS has_answer_sheet BOOLEAN NOT NULL DEFAULT true;
    `);

    // Seed default settings if missing
    await pool.query(
      `INSERT INTO saas_settings (id, data) VALUES (1, $1::jsonb) ON CONFLICT (id) DO NOTHING`,
      [JSON.stringify(DEFAULT_SETTINGS)]
    );

    // Seed predefined Main Admin if no admin exists yet
    const existingAdmin = await pool.query(
      `SELECT id FROM saas_users WHERE role = 'admin' LIMIT 1`
    );
    if (existingAdmin.rows.length === 0) {
      const { username, password } = getPredefinedAdminCredentials();
      const now = new Date().toISOString();
      await pool.query(
        `INSERT INTO saas_users (
          id, username, email, full_name, phone, school_name, role, password_hash,
          referral_code, subscription_status, papers_generated,
          referral_balance, total_referral_earned, total_referral_withdrawn, notes, created_at
        ) VALUES ($1,$2,$3,$4,$5,$6,'admin',$7,$8,'active',0,0,0,0,$9,$10)
        ON CONFLICT (username) DO NOTHING`,
        [
          makeId("usr"),
          username,
          `${username}@bisepapermaker.local`,
          "Main Administrator",
          "",
          "BISE Paper Maker HQ",
          hashPassword(password),
          "ADMIN01",
          "Predefined Super Admin account",
          now,
        ]
      );
    }
  })();

  try {
    await globalForDb.pgReadyPromise;
  } catch (err) {
    globalForDb.pgReadyPromise = undefined;
    throw err;
  }
}

function getCommissionRatesForUser(
  user: Pick<SaaSUser, "role"> | null | undefined,
  settings: AppSettings
): { directPercent: number; nestedPercent: number; isPartner: boolean } {
  if (user?.role === "partner") {
    return {
      directPercent: settings.partnerReferralCommissionPercent ?? 50,
      nestedPercent: settings.partnerNestedReferralCommissionPercent ?? 10,
      isPartner: true,
    };
  }
  return {
    directPercent: settings.referralCommissionPercent ?? 30,
    nestedPercent: settings.nestedReferralCommissionPercent ?? 5,
    isPartner: false,
  };
}

// Row mappers for Postgres
function mapPgUser(r: Record<string, unknown>): SaaSUser {
  return {
    id: String(r.id),
    username: String(r.username),
    email: String(r.email ?? ""),
    fullName: String(r.full_name),
    phone: String(r.phone ?? ""),
    schoolName: String(r.school_name ?? ""),
    role: (r.role === "admin"
      ? "admin"
      : r.role === "partner"
        ? "partner"
        : "teacher") as UserRole,
    passwordHash: String(r.password_hash),
    referralCode: String(r.referral_code),
    referredByUserId: r.referred_by_user_id ? String(r.referred_by_user_id) : null,
    referredByCode: r.referred_by_code ? String(r.referred_by_code) : null,
    subscriptionStatus: (r.subscription_status || "trial") as SubscriptionStatus,
    planTier: (r.plan_tier || "free") as PlanTier,
    subscriptionStartsAt: r.subscription_starts_at ? String(r.subscription_starts_at) : null,
    subscriptionEndsAt: r.subscription_ends_at ? String(r.subscription_ends_at) : null,
    papersGenerated: Number(r.papers_generated ?? 0),
    papersTodayCount: Number(r.papers_today_count ?? 0),
    papersTodayDate: String(r.papers_today_date ?? ""),
    trialLimitOverride:
      r.trial_limit_override === null || r.trial_limit_override === undefined
        ? null
        : Number(r.trial_limit_override),
    dailyLimitOverride:
      r.daily_limit_override === null || r.daily_limit_override === undefined
        ? null
        : Number(r.daily_limit_override),
    referralBalance: Number(r.referral_balance ?? 0),
    totalReferralEarned: Number(r.total_referral_earned ?? 0),
    totalReferralWithdrawn: Number(r.total_referral_withdrawn ?? 0),
    notes: String(r.notes ?? ""),
    createdAt: String(r.created_at),
    lastLoginAt: r.last_login_at ? String(r.last_login_at) : null,
  };
}

function mapPgPayment(r: Record<string, unknown>): PaymentRecord {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    userName: String(r.user_name),
    userUsername: String(r.user_username),
    userPhone: String(r.user_phone ?? ""),
    planTier: (r.plan_tier || "teacher_basic") as PlanTier,
    amountPkr: Number(r.amount_pkr),
    method: String(r.method) as PaymentMethod,
    senderAccount: String(r.sender_account ?? ""),
    transactionId: String(r.transaction_id),
    receiptImage: String(r.receipt_image ?? ""),
    note: String(r.note ?? ""),
    status: String(r.status) as PaymentRecord["status"],
    referralCommissionPkr: Number(r.referral_commission_pkr ?? 0),
    referrerUserId: r.referrer_user_id ? String(r.referrer_user_id) : null,
    referrerName: String(r.referrer_name ?? ""),
    nestedReferralCommissionPkr: Number(r.nested_referral_commission_pkr ?? 0),
    nestedReferrerUserId: r.nested_referrer_user_id
      ? String(r.nested_referrer_user_id)
      : null,
    nestedReferrerName: String(r.nested_referrer_name ?? ""),
    adminNote: String(r.admin_note ?? ""),
    createdAt: String(r.created_at),
    reviewedAt: r.reviewed_at ? String(r.reviewed_at) : null,
    reviewedBy: r.reviewed_by ? String(r.reviewed_by) : null,
  };
}

function mapPgPayout(r: Record<string, unknown>): PayoutRecord {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    userName: String(r.user_name),
    userUsername: String(r.user_username),
    amountPkr: Number(r.amount_pkr),
    method: String(r.method) as PaymentMethod,
    accountTitle: String(r.account_title),
    accountNumber: String(r.account_number),
    status: String(r.status) as PayoutRecord["status"],
    transactionRef: String(r.transaction_ref ?? ""),
    adminNote: String(r.admin_note ?? ""),
    createdAt: String(r.created_at),
    processedAt: r.processed_at ? String(r.processed_at) : null,
  };
}

function mapPgLog(r: Record<string, unknown>): ActivityLog {
  return {
    id: String(r.id),
    actorId: r.actor_id ? String(r.actor_id) : null,
    actorUsername: String(r.actor_username),
    action: String(r.action),
    details: String(r.details ?? ""),
    ipAddress: r.ip_address ? String(r.ip_address) : "",
    userAgent: r.user_agent ? String(r.user_agent) : "",
    createdAt: String(r.created_at),
  };
}

function mapPgLoginLog(r: Record<string, unknown>): LoginLogRecord {
  return {
    id: String(r.id),
    userId: r.user_id ? String(r.user_id) : null,
    username: String(r.username),
    fullName: String(r.full_name ?? ""),
    role: String(r.role ?? "teacher"),
    schoolName: String(r.school_name ?? ""),
    status: r.status === "failed" ? "failed" : "success",
    reason: String(r.reason ?? ""),
    ipAddress: String(r.ip_address ?? ""),
    userAgent: String(r.user_agent ?? ""),
    createdAt: String(r.created_at),
  };
}

function computeSyllabusScope(
  className: string,
  subject: string,
  selectedChapters: string[],
  smartSyllabus: boolean
): SyllabusScopeType {
  const cls = CURRICULUM.find((c) => c.label === className);
  const sub = cls?.subjects.find((s) => s.name === subject);
  if (!sub || sub.chapters.length === 0) {
    return selectedChapters.length === 0 ? "Full Book" : "Chapter-wise";
  }

  const activeChapters = smartSyllabus
    ? sub.chapters.filter((ch) => !sub.alpExcludedChapters?.includes(ch))
    : sub.chapters;

  const totalActive = Math.max(1, activeChapters.length);
  const count = selectedChapters.length;

  if (count === 0 || count >= totalActive) {
    return "Full Book";
  }
  const ratio = count / totalActive;
  if (ratio >= 0.85) {
    return "Full Book";
  }
  if (ratio >= 0.4 && ratio <= 0.65 && count >= 2) {
    return "Half Book";
  }
  return "Chapter-wise";
}

function mapPgPaperLogSummary(r: Record<string, unknown>): GeneratedPaperLogSummary {
  const selectedChapters = Array.isArray(r.selected_chapters)
    ? r.selected_chapters.map(String)
    : [];
  const className = String(r.class_name ?? "");
  const subject = String(r.subject ?? "");
  const smartSyllabus = Boolean(r.smart_syllabus);
  const rawScope = String(r.syllabus_scope ?? "");
  const syllabusScope: SyllabusScopeType =
    rawScope === "Full Book" ||
    rawScope === "Half Book" ||
    rawScope === "Chapter-wise"
      ? rawScope
      : computeSyllabusScope(className, subject, selectedChapters, smartSyllabus);

  return {
    id: String(r.id),
    userId: String(r.user_id),
    username: String(r.username),
    fullName: String(r.full_name ?? ""),
    schoolName: String(r.school_name ?? ""),
    board: String(r.board ?? ""),
    className,
    subject,
    medium: String(r.medium ?? ""),
    totalMarks: Number(r.total_marks ?? 0),
    smartSyllabus,
    syllabusScope,
    hasAnswerSheet: r.has_answer_sheet !== false,
    includeBookB: Boolean(r.include_book_b),
    selectedChapters,
    modelUsed: String(r.model_used ?? ""),
    institutionName: String(r.institution_name ?? ""),
    testTitle: String(r.test_title ?? ""),
    createdAt: String(r.created_at),
  };
}

// ============================================================================
// LOCAL FILE JSON FALLBACK (DEV / NO DATABASE_URL)
// ============================================================================
function getLocalDbPath(): string {
  // On Vercel without DATABASE_URL, /tmp is writable (ephemeral); locally use .data/saas-db.json
  const baseDir = process.env.VERCEL
    ? path.join("/tmp", "bise-paper-maker-data")
    : path.join(process.cwd(), ".data");
  return path.join(baseDir, "saas-db.json");
}

async function withLocalLock<T>(fn: () => Promise<T>): Promise<T> {
  const prev = globalForDb.localMutex ?? Promise.resolve();
  let release!: () => void;
  globalForDb.localMutex = new Promise<void>((res) => {
    release = res;
  });
  await prev;
  try {
    return await fn();
  } finally {
    release();
  }
}

async function readLocalDb(): Promise<LocalDbSchema> {
  const filePath = getLocalDbPath();
  try {
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<LocalDbSchema>;
    const db: LocalDbSchema = {
      users: Array.isArray(parsed.users)
        ? parsed.users.map((u) => ({
            ...u,
            planTier: u.planTier || (u.subscriptionStatus === "active" ? "teacher_basic" : "free"),
            papersTodayCount: Number(u.papersTodayCount ?? 0),
            papersTodayDate: u.papersTodayDate || "",
            dailyLimitOverride: u.dailyLimitOverride ?? null,
          }))
        : [],
      payments: Array.isArray(parsed.payments)
        ? parsed.payments.map((p) => ({
            ...p,
            planTier: p.planTier || "teacher_basic",
            nestedReferralCommissionPkr: Number(p.nestedReferralCommissionPkr ?? 0),
            nestedReferrerUserId: p.nestedReferrerUserId ?? null,
            nestedReferrerName: p.nestedReferrerName ?? "",
          }))
        : [],
      payouts: Array.isArray(parsed.payouts) ? parsed.payouts : [],
      settings: mergeSettings(parsed.settings),
      logs: Array.isArray(parsed.logs) ? parsed.logs : [],
      loginLogs: Array.isArray(parsed.loginLogs) ? parsed.loginLogs : [],
      paperLogs: Array.isArray(parsed.paperLogs) ? parsed.paperLogs : [],
    };
    if (!db.users.some((u) => u.role === "admin")) {
      db.users.push(createSeedAdminUser());
      await writeLocalDb(db);
    }
    return db;
  } catch {
    const seeded: LocalDbSchema = {
      users: [createSeedAdminUser()],
      payments: [],
      payouts: [],
      settings: { ...DEFAULT_SETTINGS, updatedAt: new Date().toISOString() },
      logs: [
        {
          id: makeId("log"),
          actorId: null,
          actorUsername: "system",
          action: "SYSTEM_INIT",
          details: "Initialized SaaS database & predefined Main Admin account.",
          createdAt: new Date().toISOString(),
        },
      ],
      loginLogs: [],
      paperLogs: [],
    };
    await writeLocalDb(seeded);
    return seeded;
  }
}

async function writeLocalDb(db: LocalDbSchema): Promise<void> {
  const filePath = getLocalDbPath();
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(db, null, 2), "utf8");
}

function createSeedAdminUser(): SaaSUser {
  const { username, password } = getPredefinedAdminCredentials();
  return {
    id: makeId("usr"),
    username,
    email: `${username}@bisepapermaker.local`,
    fullName: "Main Administrator",
    phone: "",
    schoolName: "BISE Paper Maker HQ",
    role: "admin",
    passwordHash: hashPassword(password),
    referralCode: "ADMIN01",
    referredByUserId: null,
    referredByCode: null,
    subscriptionStatus: "active",
    planTier: "academy_enterprise",
    subscriptionStartsAt: new Date().toISOString(),
    subscriptionEndsAt: null,
    papersGenerated: 0,
    papersTodayCount: 0,
    papersTodayDate: "",
    trialLimitOverride: null,
    dailyLimitOverride: null,
    referralBalance: 0,
    totalReferralEarned: 0,
    totalReferralWithdrawn: 0,
    notes: "Predefined Super Admin account",
    createdAt: new Date().toISOString(),
    lastLoginAt: null,
  };
}

// ============================================================================
// PUBLIC REPOSITORY API (WORKS IDENTICALLY ON POSTGRES & LOCAL FILE)
// ============================================================================

export async function getSettings(): Promise<AppSettings> {
  if (getStorageMode() === "postgres") {
    await ensurePgReady();
    const res = await getPool().query(`SELECT data FROM saas_settings WHERE id = 1`);
    const data = (res.rows[0]?.data || {}) as Partial<AppSettings>;
    return mergeSettings(data);
  }
  return withLocalLock(async () => {
    const db = await readLocalDb();
    return mergeSettings(db.settings);
  });
}

export async function updateSettings(
  patch: Partial<AppSettings>,
  actor: Pick<SaaSUser, "id" | "username">
): Promise<AppSettings> {
  const now = new Date().toISOString();
  if (getStorageMode() === "postgres") {
    await ensurePgReady();
    const current = await getSettings();
    const next: AppSettings = mergeSettings({
      ...current,
      ...patch,
      enabledServices: patch.enabledServices
        ? { ...current.enabledServices, ...patch.enabledServices }
        : current.enabledServices,
      updatedAt: now,
    });
    await getPool().query(
      `UPDATE saas_settings SET data = $1::jsonb WHERE id = 1`,
      [JSON.stringify(next)]
    );
    await addActivityLog(actor.id, actor.username, "SETTINGS_UPDATED", `Updated SaaS settings (Price: Rs.${next.accountPricePkr}, Teacher Ref: ${next.referralCommissionPercent}%/${next.nestedReferralCommissionPercent}%, Partner Ref: ${next.partnerReferralCommissionPercent}%/${next.partnerNestedReferralCommissionPercent}%, Duration: ${next.subscriptionDays}d)`);
    return next;
  }
  return withLocalLock(async () => {
    const db = await readLocalDb();
    db.settings = mergeSettings({
      ...db.settings,
      ...patch,
      enabledServices: patch.enabledServices
        ? { ...db.settings.enabledServices, ...patch.enabledServices }
        : db.settings.enabledServices,
      updatedAt: now,
    });
    db.logs.unshift({
      id: makeId("log"),
      actorId: actor.id,
      actorUsername: actor.username,
      action: "SETTINGS_UPDATED",
      details: `Updated SaaS settings (Price: Rs.${db.settings.accountPricePkr}, Teacher Ref: ${db.settings.referralCommissionPercent}%/${db.settings.nestedReferralCommissionPercent}%, Partner Ref: ${db.settings.partnerReferralCommissionPercent}%/${db.settings.partnerNestedReferralCommissionPercent}%, Duration: ${db.settings.subscriptionDays}d)`,
      createdAt: now,
    });
    db.logs = db.logs.slice(0, 300);
    await writeLocalDb(db);
    return db.settings;
  });
}

export async function addActivityLog(
  actorId: string | null,
  actorUsername: string,
  action: string,
  details: string,
  meta?: { ipAddress?: string; userAgent?: string }
): Promise<void> {
  const now = new Date().toISOString();
  const id = makeId("log");
  const ipAddress = meta?.ipAddress || "";
  const userAgent = meta?.userAgent || "";
  if (getStorageMode() === "postgres") {
    await ensurePgReady();
    await getPool().query(
      `INSERT INTO saas_logs (id, actor_id, actor_username, action, details, ip_address, user_agent, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [id, actorId, actorUsername, action, details, ipAddress, userAgent, now]
    );
    return;
  }
  await withLocalLock(async () => {
    const db = await readLocalDb();
    db.logs.unshift({
      id,
      actorId,
      actorUsername,
      action,
      details,
      ipAddress,
      userAgent,
      createdAt: now,
    });
    db.logs = db.logs.slice(0, 500);
    await writeLocalDb(db);
  });
}

export async function recordLoginEvent(input: {
  userId: string | null;
  username: string;
  fullName?: string;
  role?: string;
  schoolName?: string;
  status: "success" | "failed";
  reason?: string;
  ipAddress?: string;
  userAgent?: string;
}): Promise<LoginLogRecord> {
  const now = new Date().toISOString();
  const rec: LoginLogRecord = {
    id: makeId("lgn"),
    userId: input.userId,
    username: input.username,
    fullName: input.fullName || "",
    role: input.role || "unknown",
    schoolName: input.schoolName || "",
    status: input.status,
    reason: input.reason || "",
    ipAddress: input.ipAddress || "",
    userAgent: input.userAgent || "",
    createdAt: now,
  };

  if (getStorageMode() === "postgres") {
    await ensurePgReady();
    await getPool().query(
      `INSERT INTO saas_login_logs (
        id, user_id, username, full_name, role, school_name, status, reason, ip_address, user_agent, created_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [
        rec.id,
        rec.userId,
        rec.username,
        rec.fullName,
        rec.role,
        rec.schoolName,
        rec.status,
        rec.reason,
        rec.ipAddress,
        rec.userAgent,
        rec.createdAt,
      ]
    );
    return rec;
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    db.loginLogs.unshift(rec);
    db.loginLogs = db.loginLogs.slice(0, 500);
    await writeLocalDb(db);
    return rec;
  });
}

export async function listLoginLogs(limit = 200): Promise<LoginLogRecord[]> {
  if (getStorageMode() === "postgres") {
    await ensurePgReady();
    const res = await getPool().query(
      `SELECT * FROM saas_login_logs ORDER BY created_at DESC LIMIT $1`,
      [limit]
    );
    return res.rows.map(mapPgLoginLog);
  }
  return withLocalLock(async () => {
    const db = await readLocalDb();
    return db.loginLogs.slice(0, limit);
  });
}

export async function recordGeneratedPaperLog(input: {
  user: SaaSUser;
  paper: GeneratedPaper;
  modelUsed: string;
}): Promise<GeneratedPaperLogSummary> {
  const now = new Date().toISOString();
  const cfg = input.paper.config;
  // Strip any large base64 logo from stored snapshot to keep DB lean
  const leanSnapshot: GeneratedPaper = {
    ...input.paper,
    config: { ...cfg, watermarkLogo: "" },
  };
  const selectedChapters = Array.isArray(cfg.selectedChapters)
    ? cfg.selectedChapters
    : [];
  const smartSyllabus = Boolean(cfg.smartSyllabus);
  const syllabusScope = computeSyllabusScope(
    cfg.className,
    cfg.subject,
    selectedChapters,
    smartSyllabus
  );
  const hasAnswerSheet =
    Boolean(cfg.includeAnswerKey) ||
    input.paper.mcqs.length > 0 ||
    input.paper.shortSections.some((s) => s.questions.length > 0);

  const rec: GeneratedPaperLogFull = {
    id: makeId("plg"),
    userId: input.user.id,
    username: input.user.username,
    fullName: input.user.fullName,
    schoolName: input.user.schoolName,
    board: cfg.board,
    className: cfg.className,
    subject: cfg.subject,
    medium: cfg.medium,
    totalMarks: input.paper.totalMarks,
    smartSyllabus,
    syllabusScope,
    hasAnswerSheet,
    includeBookB: Boolean(cfg.includeBookB),
    selectedChapters,
    modelUsed: input.modelUsed,
    institutionName: cfg.institutionName || "",
    testTitle: cfg.testTitle || "",
    paperSnapshot: leanSnapshot,
    createdAt: now,
  };

  if (getStorageMode() === "postgres") {
    await ensurePgReady();
    await getPool().query(
      `INSERT INTO saas_paper_logs (
        id, user_id, username, full_name, school_name, board, class_name, subject,
        medium, total_marks, smart_syllabus, syllabus_scope, has_answer_sheet,
        include_book_b, selected_chapters,
        model_used, institution_name, test_title, paper_snapshot, created_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15::jsonb,$16,$17,$18,$19::jsonb,$20)`,
      [
        rec.id,
        rec.userId,
        rec.username,
        rec.fullName,
        rec.schoolName,
        rec.board,
        rec.className,
        rec.subject,
        rec.medium,
        rec.totalMarks,
        rec.smartSyllabus,
        rec.syllabusScope,
        rec.hasAnswerSheet,
        rec.includeBookB,
        JSON.stringify(rec.selectedChapters),
        rec.modelUsed,
        rec.institutionName,
        rec.testTitle,
        JSON.stringify(rec.paperSnapshot),
        rec.createdAt,
      ]
    );
    const { paperSnapshot: _ignored, ...summary } = rec;
    void _ignored;
    return summary;
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    db.paperLogs.unshift(rec);
    db.paperLogs = db.paperLogs.slice(0, 400);
    await writeLocalDb(db);
    const { paperSnapshot: _ignored, ...summary } = rec;
    void _ignored;
    return summary;
  });
}

export async function listGeneratedPaperLogs(
  limit = 200
): Promise<GeneratedPaperLogSummary[]> {
  if (getStorageMode() === "postgres") {
    await ensurePgReady();
    const res = await getPool().query(
      `SELECT id, user_id, username, full_name, school_name, board, class_name, subject,
              medium, total_marks, smart_syllabus, syllabus_scope, has_answer_sheet,
              include_book_b, selected_chapters,
              model_used, institution_name, test_title, created_at
       FROM saas_paper_logs ORDER BY created_at DESC LIMIT $1`,
      [limit]
    );
    return res.rows.map(mapPgPaperLogSummary);
  }
  return withLocalLock(async () => {
    const db = await readLocalDb();
    return db.paperLogs.slice(0, limit).map((item) => {
      const { paperSnapshot: _ignored, ...summary } = item;
      void _ignored;
      return {
        ...summary,
        syllabusScope:
          summary.syllabusScope ||
          computeSyllabusScope(
            summary.className,
            summary.subject,
            summary.selectedChapters,
            summary.smartSyllabus
          ),
        hasAnswerSheet: summary.hasAnswerSheet !== false,
      };
    });
  });
}

export async function listGeneratedPaperLogsForUser(
  userId: string,
  limit = 200
): Promise<GeneratedPaperLogSummary[]> {
  if (getStorageMode() === "postgres") {
    await ensurePgReady();
    const res = await getPool().query(
      `SELECT id, user_id, username, full_name, school_name, board, class_name, subject,
              medium, total_marks, smart_syllabus, syllabus_scope, has_answer_sheet,
              include_book_b, selected_chapters,
              model_used, institution_name, test_title, created_at
       FROM saas_paper_logs WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2`,
      [userId, limit]
    );
    return res.rows.map(mapPgPaperLogSummary);
  }
  return withLocalLock(async () => {
    const db = await readLocalDb();
    return db.paperLogs
      .filter((p) => p.userId === userId)
      .slice(0, limit)
      .map((item) => {
        const { paperSnapshot: _ignored, ...summary } = item;
        void _ignored;
        return {
          ...summary,
          syllabusScope:
            summary.syllabusScope ||
            computeSyllabusScope(
              summary.className,
              summary.subject,
              summary.selectedChapters,
              summary.smartSyllabus
            ),
          hasAnswerSheet: summary.hasAnswerSheet !== false,
        };
      });
  });
}

export async function deleteGeneratedPaperLog(
  id: string,
  requester: Pick<SaaSUser, "id" | "role">
): Promise<boolean> {
  if (getStorageMode() === "postgres") {
    await ensurePgReady();
    const res =
      requester.role === "admin"
        ? await getPool().query(`DELETE FROM saas_paper_logs WHERE id = $1`, [
            id,
          ])
        : await getPool().query(
            `DELETE FROM saas_paper_logs WHERE id = $1 AND user_id = $2`,
            [id, requester.id]
          );
    return (res.rowCount ?? 0) > 0;
  }
  return withLocalLock(async () => {
    const db = await readLocalDb();
    const before = db.paperLogs.length;
    db.paperLogs = db.paperLogs.filter((p) => {
      if (p.id !== id) return true;
      if (requester.role === "admin" || p.userId === requester.id) return false;
      return true;
    });
    const deleted = db.paperLogs.length < before;
    if (deleted) await writeLocalDb(db);
    return deleted;
  });
}

export async function getGeneratedPaperLogById(
  id: string
): Promise<GeneratedPaperLogFull | null> {
  if (getStorageMode() === "postgres") {
    await ensurePgReady();
    const res = await getPool().query(
      `SELECT * FROM saas_paper_logs WHERE id = $1 LIMIT 1`,
      [id]
    );
    if (!res.rows[0]) return null;
    const row = res.rows[0];
    return {
      ...mapPgPaperLogSummary(row),
      paperSnapshot: row.paper_snapshot as GeneratedPaper,
    };
  }
  return withLocalLock(async () => {
    const db = await readLocalDb();
    return db.paperLogs.find((p) => p.id === id) ?? null;
  });
}

export async function listActivityLogs(limit = 100): Promise<ActivityLog[]> {
  if (getStorageMode() === "postgres") {
    await ensurePgReady();
    const res = await getPool().query(
      `SELECT * FROM saas_logs ORDER BY created_at DESC LIMIT $1`,
      [limit]
    );
    return res.rows.map(mapPgLog);
  }
  return withLocalLock(async () => {
    const db = await readLocalDb();
    return db.logs.slice(0, limit);
  });
}

export async function getUserById(id: string): Promise<SaaSUser | null> {
  if (getStorageMode() === "postgres") {
    await ensurePgReady();
    const res = await getPool().query(`SELECT * FROM saas_users WHERE id = $1`, [id]);
    return res.rows[0] ? mapPgUser(res.rows[0]) : null;
  }
  return withLocalLock(async () => {
    const db = await readLocalDb();
    return db.users.find((u) => u.id === id) ?? null;
  });
}

export async function getUserByUsernameOrEmail(identifier: string): Promise<SaaSUser | null> {
  const norm = identifier.trim().toLowerCase();
  if (!norm) return null;
  if (getStorageMode() === "postgres") {
    await ensurePgReady();
    const res = await getPool().query(
      `SELECT * FROM saas_users WHERE LOWER(username) = $1 OR (email <> '' AND LOWER(email) = $1) LIMIT 1`,
      [norm]
    );
    return res.rows[0] ? mapPgUser(res.rows[0]) : null;
  }
  return withLocalLock(async () => {
    const db = await readLocalDb();
    return (
      db.users.find(
        (u) =>
          u.username.toLowerCase() === norm ||
          (u.email && u.email.toLowerCase() === norm)
      ) ?? null
    );
  });
}

export async function getUserByReferralCode(code: string): Promise<SaaSUser | null> {
  const norm = code.trim().toUpperCase();
  if (!norm) return null;
  if (getStorageMode() === "postgres") {
    await ensurePgReady();
    const res = await getPool().query(
      `SELECT * FROM saas_users WHERE UPPER(referral_code) = $1 LIMIT 1`,
      [norm]
    );
    return res.rows[0] ? mapPgUser(res.rows[0]) : null;
  }
  return withLocalLock(async () => {
    const db = await readLocalDb();
    return db.users.find((u) => u.referralCode.toUpperCase() === norm) ?? null;
  });
}

export async function listAllUsers(): Promise<SaaSUser[]> {
  if (getStorageMode() === "postgres") {
    await ensurePgReady();
    const res = await getPool().query(
      `SELECT * FROM saas_users ORDER BY created_at DESC`
    );
    return res.rows.map(mapPgUser);
  }
  return withLocalLock(async () => {
    const db = await readLocalDb();
    return [...db.users].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  });
}

export async function createUser(input: {
  username: string;
  email?: string;
  fullName: string;
  phone?: string;
  schoolName?: string;
  password: string;
  referralCodeUsed?: string;
  role?: UserRole;
  subscriptionStatus?: SubscriptionStatus;
  planTier?: PlanTier;
  subscriptionDays?: number;
  notes?: string;
}): Promise<SaaSUser> {
  const username = input.username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
  if (username.length < 3) {
    throw new Error("Username must be at least 3 characters (letters, numbers, . _ -).");
  }
  if (!input.password || input.password.length < 6) {
    throw new Error("Password must be at least 6 characters.");
  }

  const email = (input.email || "").trim().toLowerCase();
  const fullName = input.fullName.trim() || username;
  const phone = (input.phone || "").trim();
  const schoolName = (input.schoolName || "").trim();
  const role: UserRole =
    input.role === "admin"
      ? "admin"
      : input.role === "partner"
        ? "partner"
        : "teacher";
  const now = new Date().toISOString();

  // Check duplicate username or email
  const existing = await getUserByUsernameOrEmail(username);
  if (existing) {
    throw new Error("That username is already registered. Please choose another.");
  }
  if (email) {
    const existingEmail = await getUserByUsernameOrEmail(email);
    if (existingEmail) {
      throw new Error("That email is already registered.");
    }
  }

  // Resolve referrer if referral code provided
  let referredByUserId: string | null = null;
  let referredByCode: string | null = null;
  if (input.referralCodeUsed?.trim()) {
    const refUser = await getUserByReferralCode(input.referralCodeUsed);
    if (!refUser) {
      throw new Error("Invalid referral code. Leave it blank or check the code from your referrer.");
    }
    referredByUserId = refUser.id;
    referredByCode = refUser.referralCode;
  }

  // Generate unique referral code
  let referralCode = generateReferralCodeFromName(username);
  for (let i = 0; i < 10; i++) {
    const conflict = await getUserByReferralCode(referralCode);
    if (!conflict) break;
    referralCode = generateReferralCodeFromName(`${username}${i}`);
  }

  const status: SubscriptionStatus =
    input.subscriptionStatus || (role === "admin" ? "active" : "trial");
  const planTier: PlanTier =
    role === "admin"
      ? "academy_enterprise"
      : input.planTier
        ? input.planTier
        : status === "active"
          ? "teacher_basic"
          : "free";
  let subscriptionStartsAt: string | null = null;
  let subscriptionEndsAt: string | null = null;
  if (status === "active" && role !== "admin") {
    const days = input.subscriptionDays || 30;
    subscriptionStartsAt = now;
    subscriptionEndsAt = new Date(
      Date.now() + days * 24 * 60 * 60 * 1000
    ).toISOString();
  }

  const newUser: SaaSUser = {
    id: makeId("usr"),
    username,
    email,
    fullName,
    phone,
    schoolName,
    role,
    passwordHash: hashPassword(input.password),
    referralCode,
    referredByUserId,
    referredByCode,
    subscriptionStatus: status,
    planTier,
    subscriptionStartsAt,
    subscriptionEndsAt,
    papersGenerated: 0,
    papersTodayCount: 0,
    papersTodayDate: "",
    trialLimitOverride: null,
    dailyLimitOverride: null,
    referralBalance: 0,
    totalReferralEarned: 0,
    totalReferralWithdrawn: 0,
    notes: input.notes || "",
    createdAt: now,
    lastLoginAt: null,
  };

  if (getStorageMode() === "postgres") {
    await ensurePgReady();
    await getPool().query(
      `INSERT INTO saas_users (
        id, username, email, full_name, phone, school_name, role, password_hash,
        referral_code, referred_by_user_id, referred_by_code,
        subscription_status, plan_tier, subscription_starts_at, subscription_ends_at,
        papers_generated, papers_today_count, papers_today_date,
        trial_limit_override, daily_limit_override, referral_balance,
        total_referral_earned, total_referral_withdrawn, notes, created_at, last_login_at
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26
      )`,
      [
        newUser.id,
        newUser.username,
        newUser.email,
        newUser.fullName,
        newUser.phone,
        newUser.schoolName,
        newUser.role,
        newUser.passwordHash,
        newUser.referralCode,
        newUser.referredByUserId,
        newUser.referredByCode,
        newUser.subscriptionStatus,
        newUser.planTier,
        newUser.subscriptionStartsAt,
        newUser.subscriptionEndsAt,
        newUser.papersGenerated,
        newUser.papersTodayCount,
        newUser.papersTodayDate,
        newUser.trialLimitOverride,
        newUser.dailyLimitOverride,
        newUser.referralBalance,
        newUser.totalReferralEarned,
        newUser.totalReferralWithdrawn,
        newUser.notes,
        newUser.createdAt,
        newUser.lastLoginAt,
      ]
    );
    await addActivityLog(
      newUser.id,
      newUser.username,
      "USER_SIGNUP",
      referredByCode
        ? `Signed up with referral code ${referredByCode}`
        : "Signed up (direct)"
    );
    return newUser;
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    db.users.unshift(newUser);
    db.logs.unshift({
      id: makeId("log"),
      actorId: newUser.id,
      actorUsername: newUser.username,
      action: "USER_SIGNUP",
      details: referredByCode
        ? `Signed up with referral code ${referredByCode}`
        : "Signed up (direct)",
      createdAt: now,
    });
    db.logs = db.logs.slice(0, 300);
    await writeLocalDb(db);
    return newUser;
  });
}

export async function recordUserLogin(userId: string): Promise<void> {
  const now = new Date().toISOString();
  if (getStorageMode() === "postgres") {
    await ensurePgReady();
    await getPool().query(
      `UPDATE saas_users SET last_login_at = $1 WHERE id = $2`,
      [now, userId]
    );
    return;
  }
  await withLocalLock(async () => {
    const db = await readLocalDb();
    const u = db.users.find((x) => x.id === userId);
    if (u) {
      u.lastLoginAt = now;
      await writeLocalDb(db);
    }
  });
}

export async function incrementPapersGenerated(userId: string): Promise<void> {
  const todayPkt = getPakistanDateString();
  if (getStorageMode() === "postgres") {
    await ensurePgReady();
    await getPool().query(
      `UPDATE saas_users
       SET papers_generated = papers_generated + 1,
           papers_today_count = CASE WHEN papers_today_date = $2 THEN papers_today_count + 1 ELSE 1 END,
           papers_today_date = $2
       WHERE id = $1`,
      [userId, todayPkt]
    );
    return;
  }
  await withLocalLock(async () => {
    const db = await readLocalDb();
    const u = db.users.find((x) => x.id === userId);
    if (u) {
      u.papersGenerated += 1;
      if (u.papersTodayDate === todayPkt) {
        u.papersTodayCount += 1;
      } else {
        u.papersTodayDate = todayPkt;
        u.papersTodayCount = 1;
      }
      await writeLocalDb(db);
    }
  });
}

export async function updateUserFields(
  userId: string,
  patch: Partial<{
    username: string;
    email: string;
    fullName: string;
    phone: string;
    schoolName: string;
    role: UserRole;
    password: string;
    referralCode: string;
    subscriptionStatus: SubscriptionStatus;
    planTier: PlanTier;
    subscriptionStartsAt: string | null;
    subscriptionEndsAt: string | null;
    trialLimitOverride: number | null;
    dailyLimitOverride: number | null;
    referralBalance: number;
    totalReferralEarned: number;
    totalReferralWithdrawn: number;
    notes: string;
  }>
): Promise<SaaSUser> {
  const current = await getUserById(userId);
  if (!current) throw new Error("User not found.");

  let nextUsername = current.username;
  if (patch.username !== undefined) {
    const clean = patch.username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
    if (clean.length < 3) throw new Error("Username must be at least 3 characters.");
    if (clean !== current.username) {
      const conflict = await getUserByUsernameOrEmail(clean);
      if (conflict && conflict.id !== userId) {
        throw new Error("Username already taken.");
      }
      nextUsername = clean;
    }
  }

  let nextRefCode = current.referralCode;
  if (patch.referralCode !== undefined) {
    const cleanRef = patch.referralCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (cleanRef.length < 3) throw new Error("Referral code must be at least 3 characters.");
    if (cleanRef !== current.referralCode) {
      const conflict = await getUserByReferralCode(cleanRef);
      if (conflict && conflict.id !== userId) {
        throw new Error("Referral code already taken.");
      }
      nextRefCode = cleanRef;
    }
  }

  const updated: SaaSUser = {
    ...current,
    username: nextUsername,
    email: patch.email !== undefined ? patch.email.trim().toLowerCase() : current.email,
    fullName: patch.fullName !== undefined ? patch.fullName.trim() : current.fullName,
    phone: patch.phone !== undefined ? patch.phone.trim() : current.phone,
    schoolName: patch.schoolName !== undefined ? patch.schoolName.trim() : current.schoolName,
    role: patch.role !== undefined ? patch.role : current.role,
    passwordHash:
      patch.password && patch.password.length >= 6
        ? hashPassword(patch.password)
        : current.passwordHash,
    referralCode: nextRefCode,
    subscriptionStatus:
      patch.subscriptionStatus !== undefined
        ? patch.subscriptionStatus
        : current.subscriptionStatus,
    planTier: patch.planTier !== undefined ? patch.planTier : current.planTier,
    subscriptionStartsAt:
      patch.subscriptionStartsAt !== undefined
        ? patch.subscriptionStartsAt
        : current.subscriptionStartsAt,
    subscriptionEndsAt:
      patch.subscriptionEndsAt !== undefined
        ? patch.subscriptionEndsAt
        : current.subscriptionEndsAt,
    trialLimitOverride:
      patch.trialLimitOverride !== undefined
        ? patch.trialLimitOverride
        : current.trialLimitOverride,
    dailyLimitOverride:
      patch.dailyLimitOverride !== undefined
        ? patch.dailyLimitOverride
        : current.dailyLimitOverride,
    referralBalance:
      patch.referralBalance !== undefined
        ? Math.max(0, Math.round(patch.referralBalance))
        : current.referralBalance,
    totalReferralEarned:
      patch.totalReferralEarned !== undefined
        ? Math.max(0, Math.round(patch.totalReferralEarned))
        : current.totalReferralEarned,
    totalReferralWithdrawn:
      patch.totalReferralWithdrawn !== undefined
        ? Math.max(0, Math.round(patch.totalReferralWithdrawn))
        : current.totalReferralWithdrawn,
    notes: patch.notes !== undefined ? patch.notes : current.notes,
  };

  if (getStorageMode() === "postgres") {
    await ensurePgReady();
    await getPool().query(
      `UPDATE saas_users SET
        username=$1, email=$2, full_name=$3, phone=$4, school_name=$5, role=$6,
        password_hash=$7, referral_code=$8, subscription_status=$9, plan_tier=$10,
        subscription_starts_at=$11, subscription_ends_at=$12,
        trial_limit_override=$13, daily_limit_override=$14,
        referral_balance=$15, total_referral_earned=$16, total_referral_withdrawn=$17,
        notes=$18
      WHERE id=$19`,
      [
        updated.username,
        updated.email,
        updated.fullName,
        updated.phone,
        updated.schoolName,
        updated.role,
        updated.passwordHash,
        updated.referralCode,
        updated.subscriptionStatus,
        updated.planTier,
        updated.subscriptionStartsAt,
        updated.subscriptionEndsAt,
        updated.trialLimitOverride,
        updated.dailyLimitOverride,
        updated.referralBalance,
        updated.totalReferralEarned,
        updated.totalReferralWithdrawn,
        updated.notes,
        userId,
      ]
    );
    return updated;
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    const idx = db.users.findIndex((u) => u.id === userId);
    if (idx === -1) throw new Error("User not found.");
    db.users[idx] = updated;
    await writeLocalDb(db);
    return updated;
  });
}

export async function deleteUserById(userId: string): Promise<void> {
  if (getStorageMode() === "postgres") {
    await ensurePgReady();
    await getPool().query(`DELETE FROM saas_users WHERE id = $1`, [userId]);
    return;
  }
  await withLocalLock(async () => {
    const db = await readLocalDb();
    db.users = db.users.filter((u) => u.id !== userId);
    await writeLocalDb(db);
  });
}

// ============================================================================
// PAYMENTS & AUTO-30% REFERRAL CREDIT
// ============================================================================

export async function listPayments(userId?: string): Promise<PaymentRecord[]> {
  if (getStorageMode() === "postgres") {
    await ensurePgReady();
    const res = userId
      ? await getPool().query(
          `SELECT * FROM saas_payments WHERE user_id = $1 ORDER BY created_at DESC`,
          [userId]
        )
      : await getPool().query(
          `SELECT * FROM saas_payments ORDER BY created_at DESC`
        );
    return res.rows.map(mapPgPayment);
  }
  return withLocalLock(async () => {
    const db = await readLocalDb();
    const list = userId
      ? db.payments.filter((p) => p.userId === userId)
      : db.payments;
    return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  });
}

export async function submitPayment(input: {
  user: SaaSUser;
  planTier?: PlanTier;
  amountPkr?: number;
  method: PaymentMethod;
  senderAccount: string;
  transactionId: string;
  receiptImage?: string;
  note?: string;
}): Promise<PaymentRecord> {
  const settings = await getSettings();
  const planTier: PlanTier =
    input.planTier && input.planTier !== "free"
      ? input.planTier
      : "teacher_basic";
  const planDef = getPlanByTier(planTier, settings);
  const amountPkr =
    input.amountPkr && input.amountPkr > 0
      ? Math.round(input.amountPkr)
      : planDef.pricePkr;

  const trx = input.transactionId.trim();
  if (!trx || trx.length < 4) {
    throw new Error("Please enter a valid Transaction ID (Trx ID).");
  }

  let referrerName = "";
  let l1Referrer: SaaSUser | null = null;
  let nestedReferrerUserId: string | null = null;
  let nestedReferrerName = "";
  let l2Referrer: SaaSUser | null = null;
  if (input.user.referredByUserId) {
    const ref = await getUserById(input.user.referredByUserId);
    if (ref) {
      l1Referrer = ref;
      referrerName = `${ref.fullName} (@${ref.username})${ref.role === "partner" ? " [Partner]" : ""}`;
      if (
        ref.referredByUserId &&
        ref.referredByUserId !== input.user.id &&
        ref.referredByUserId !== ref.id
      ) {
        const l2Ref = await getUserById(ref.referredByUserId);
        if (l2Ref) {
          l2Referrer = l2Ref;
          nestedReferrerUserId = l2Ref.id;
          nestedReferrerName = `${l2Ref.fullName} (@${l2Ref.username})${l2Ref.role === "partner" ? " [Partner]" : ""}`;
        }
      }
    }
  }

  const l1Rates = getCommissionRatesForUser(l1Referrer, settings);
  const l2Rates = getCommissionRatesForUser(l2Referrer, settings);

  const commissionPkr = input.user.referredByUserId
    ? Math.round((amountPkr * l1Rates.directPercent) / 100)
    : 0;
  const nestedCommissionPkr = nestedReferrerUserId
    ? Math.round((amountPkr * l2Rates.nestedPercent) / 100)
    : 0;

  const now = new Date().toISOString();
  const record: PaymentRecord = {
    id: makeId("pay"),
    userId: input.user.id,
    userName: input.user.fullName,
    userUsername: input.user.username,
    userPhone: input.user.phone,
    planTier,
    amountPkr,
    method: input.method,
    senderAccount: input.senderAccount.trim(),
    transactionId: trx,
    receiptImage: (input.receiptImage || "").slice(0, 600_000),
    note: (input.note || "").trim(),
    status: "pending",
    referralCommissionPkr: commissionPkr,
    referrerUserId: input.user.referredByUserId,
    referrerName,
    nestedReferralCommissionPkr: nestedCommissionPkr,
    nestedReferrerUserId,
    nestedReferrerName,
    adminNote: "",
    createdAt: now,
    reviewedAt: null,
    reviewedBy: null,
  };

  if (getStorageMode() === "postgres") {
    await ensurePgReady();
    await getPool().query(
      `INSERT INTO saas_payments (
        id, user_id, user_name, user_username, user_phone, plan_tier, amount_pkr, method,
        sender_account, transaction_id, receipt_image, note, status,
        referral_commission_pkr, referrer_user_id, referrer_name,
        nested_referral_commission_pkr, nested_referrer_user_id, nested_referrer_name,
        admin_note, created_at, reviewed_at, reviewed_by
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23)`,
      [
        record.id,
        record.userId,
        record.userName,
        record.userUsername,
        record.userPhone,
        record.planTier,
        record.amountPkr,
        record.method,
        record.senderAccount,
        record.transactionId,
        record.receiptImage,
        record.note,
        record.status,
        record.referralCommissionPkr,
        record.referrerUserId,
        record.referrerName,
        record.nestedReferralCommissionPkr,
        record.nestedReferrerUserId,
        record.nestedReferrerName,
        record.adminNote,
        record.createdAt,
        record.reviewedAt,
        record.reviewedBy,
      ]
    );
    await addActivityLog(
      input.user.id,
      input.user.username,
      "PAYMENT_SUBMITTED",
      `Submitted Rs.${amountPkr} for ${planDef.name} via ${input.method} (Trx: ${trx})`
    );
    return record;
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    db.payments.unshift(record);
    db.logs.unshift({
      id: makeId("log"),
      actorId: input.user.id,
      actorUsername: input.user.username,
      action: "PAYMENT_SUBMITTED",
      details: `Submitted Rs.${amountPkr} for ${planDef.name} via ${input.method} (Trx: ${trx})`,
      createdAt: now,
    });
    db.logs = db.logs.slice(0, 500);
    await writeLocalDb(db);
    return record;
  });
}

export async function reviewPayment(input: {
  paymentId: string;
  action: "approve" | "reject";
  adminNote?: string;
  adminUser: Pick<SaaSUser, "id" | "username">;
  customDays?: number;
}): Promise<PaymentRecord> {
  const settings = await getSettings();
  const daysToAdd =
    input.customDays && input.customDays > 0
      ? input.customDays
      : settings.subscriptionDays;
  const nowIso = new Date().toISOString();
  const nowMs = Date.now();

  if (getStorageMode() === "postgres") {
    await ensurePgReady();
    const pool = getPool();
    const pRes = await pool.query(`SELECT * FROM saas_payments WHERE id = $1`, [
      input.paymentId,
    ]);
    if (!pRes.rows[0]) throw new Error("Payment record not found.");
    const payment = mapPgPayment(pRes.rows[0]);
    if (payment.status !== "pending") {
      throw new Error(`Payment has already been ${payment.status}.`);
    }

    if (input.action === "reject") {
      await pool.query(
        `UPDATE saas_payments SET status='rejected', admin_note=$1, reviewed_at=$2, reviewed_by=$3 WHERE id=$4`,
        [input.adminNote || "", nowIso, input.adminUser.username, payment.id]
      );
      await addActivityLog(
        input.adminUser.id,
        input.adminUser.username,
        "PAYMENT_REJECTED",
        `Rejected Rs.${payment.amountPkr} payment from @${payment.userUsername} (Trx: ${payment.transactionId})`
      );
      return {
        ...payment,
        status: "rejected",
        adminNote: input.adminNote || "",
        reviewedAt: nowIso,
        reviewedBy: input.adminUser.username,
      };
    }

    // Approve: activate / extend user subscription
    const user = await getUserById(payment.userId);
    if (!user) throw new Error("Teacher account for this payment no longer exists.");

    const existingEndMs = user.subscriptionEndsAt
      ? new Date(user.subscriptionEndsAt).getTime()
      : 0;
    const baseMs = existingEndMs > nowMs ? existingEndMs : nowMs;
    const newEndIso = new Date(baseMs + daysToAdd * 24 * 60 * 60 * 1000).toISOString();
    const newStartIso = user.subscriptionStartsAt && existingEndMs > nowMs
      ? user.subscriptionStartsAt
      : nowIso;

    const l1RefUser = payment.referrerUserId
      ? await getUserById(payment.referrerUserId)
      : null;
    const l2RefUser = payment.nestedReferrerUserId
      ? await getUserById(payment.nestedReferrerUserId)
      : null;
    const l1Rates = getCommissionRatesForUser(l1RefUser, settings);
    const l2Rates = getCommissionRatesForUser(l2RefUser, settings);

    const commissionPkr = payment.referrerUserId
      ? Math.round((payment.amountPkr * l1Rates.directPercent) / 100)
      : 0;
    const nestedCommissionPkr = payment.nestedReferrerUserId
      ? Math.round((payment.amountPkr * l2Rates.nestedPercent) / 100)
      : 0;

    const activatedTier: PlanTier =
      payment.planTier && payment.planTier !== "free"
        ? payment.planTier
        : "teacher_basic";
    const activatedPlanDef = getPlanByTier(activatedTier, settings);

    await pool.query(
      `UPDATE saas_users SET subscription_status='active', plan_tier=$1, subscription_starts_at=$2, subscription_ends_at=$3 WHERE id=$4`,
      [activatedTier, newStartIso, newEndIso, user.id]
    );

    if (payment.referrerUserId && commissionPkr > 0) {
      await pool.query(
        `UPDATE saas_users SET referral_balance = referral_balance + $1, total_referral_earned = total_referral_earned + $1 WHERE id = $2`,
        [commissionPkr, payment.referrerUserId]
      );
    }

    if (payment.nestedReferrerUserId && nestedCommissionPkr > 0) {
      await pool.query(
        `UPDATE saas_users SET referral_balance = referral_balance + $1, total_referral_earned = total_referral_earned + $1 WHERE id = $2`,
        [nestedCommissionPkr, payment.nestedReferrerUserId]
      );
    }

    await pool.query(
      `UPDATE saas_payments SET status='approved', referral_commission_pkr=$1, nested_referral_commission_pkr=$2, admin_note=$3, reviewed_at=$4, reviewed_by=$5 WHERE id=$6`,
      [
        commissionPkr,
        nestedCommissionPkr,
        input.adminNote || "",
        nowIso,
        input.adminUser.username,
        payment.id,
      ]
    );

    await addActivityLog(
      input.adminUser.id,
      input.adminUser.username,
      "PAYMENT_APPROVED",
      `Approved Rs.${payment.amountPkr} (${activatedPlanDef.name}) for @${payment.userUsername} (+${daysToAdd}d)${commissionPkr > 0 ? ` • L1: Rs.${commissionPkr} (${l1Rates.directPercent}%${l1Rates.isPartner ? " Partner" : ""}) -> ${payment.referrerName}` : ""}${nestedCommissionPkr > 0 ? ` • L2 Nested: Rs.${nestedCommissionPkr} (${l2Rates.nestedPercent}%${l2Rates.isPartner ? " Partner" : ""}) -> ${payment.nestedReferrerName}` : ""}`
    );

    return {
      ...payment,
      status: "approved",
      referralCommissionPkr: commissionPkr,
      nestedReferralCommissionPkr: nestedCommissionPkr,
      adminNote: input.adminNote || "",
      reviewedAt: nowIso,
      reviewedBy: input.adminUser.username,
    };
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    const payment = db.payments.find((p) => p.id === input.paymentId);
    if (!payment) throw new Error("Payment record not found.");
    if (payment.status !== "pending") {
      throw new Error(`Payment has already been ${payment.status}.`);
    }

    if (input.action === "reject") {
      payment.status = "rejected";
      payment.adminNote = input.adminNote || "";
      payment.reviewedAt = nowIso;
      payment.reviewedBy = input.adminUser.username;
      db.logs.unshift({
        id: makeId("log"),
        actorId: input.adminUser.id,
        actorUsername: input.adminUser.username,
        action: "PAYMENT_REJECTED",
        details: `Rejected Rs.${payment.amountPkr} payment from @${payment.userUsername} (Trx: ${payment.transactionId})`,
        createdAt: nowIso,
      });
      await writeLocalDb(db);
      return payment;
    }

    const user = db.users.find((u) => u.id === payment.userId);
    if (!user) throw new Error("Teacher account for this payment no longer exists.");

    const existingEndMs = user.subscriptionEndsAt
      ? new Date(user.subscriptionEndsAt).getTime()
      : 0;
    const baseMs = existingEndMs > nowMs ? existingEndMs : nowMs;
    const activatedTier: PlanTier =
      payment.planTier && payment.planTier !== "free"
        ? payment.planTier
        : "teacher_basic";
    const activatedPlanDef = getPlanByTier(activatedTier, db.settings);

    user.subscriptionStatus = "active";
    user.planTier = activatedTier;
    user.subscriptionStartsAt =
      user.subscriptionStartsAt && existingEndMs > nowMs
        ? user.subscriptionStartsAt
        : nowIso;
    user.subscriptionEndsAt = new Date(
      baseMs + daysToAdd * 24 * 60 * 60 * 1000
    ).toISOString();

    const refUser = payment.referrerUserId
      ? db.users.find((u) => u.id === payment.referrerUserId)
      : undefined;
    const l2RefUser = payment.nestedReferrerUserId
      ? db.users.find((u) => u.id === payment.nestedReferrerUserId)
      : undefined;
    const l1Rates = getCommissionRatesForUser(refUser, db.settings);
    const l2Rates = getCommissionRatesForUser(l2RefUser, db.settings);

    const commissionPkr = payment.referrerUserId
      ? Math.round((payment.amountPkr * l1Rates.directPercent) / 100)
      : 0;
    const nestedCommissionPkr = payment.nestedReferrerUserId
      ? Math.round((payment.amountPkr * l2Rates.nestedPercent) / 100)
      : 0;

    if (refUser && commissionPkr > 0) {
      refUser.referralBalance += commissionPkr;
      refUser.totalReferralEarned += commissionPkr;
    }

    if (l2RefUser && nestedCommissionPkr > 0) {
      l2RefUser.referralBalance += nestedCommissionPkr;
      l2RefUser.totalReferralEarned += nestedCommissionPkr;
    }

    payment.status = "approved";
    payment.referralCommissionPkr = commissionPkr;
    payment.nestedReferralCommissionPkr = nestedCommissionPkr;
    payment.adminNote = input.adminNote || "";
    payment.reviewedAt = nowIso;
    payment.reviewedBy = input.adminUser.username;

    db.logs.unshift({
      id: makeId("log"),
      actorId: input.adminUser.id,
      actorUsername: input.adminUser.username,
      action: "PAYMENT_APPROVED",
      details: `Approved Rs.${payment.amountPkr} (${activatedPlanDef.name}) for @${payment.userUsername} (+${daysToAdd}d)${commissionPkr > 0 ? ` • L1: Rs.${commissionPkr} (${l1Rates.directPercent}%${l1Rates.isPartner ? " Partner" : ""}) -> ${payment.referrerName}` : ""}${nestedCommissionPkr > 0 ? ` • L2 Nested: Rs.${nestedCommissionPkr} (${l2Rates.nestedPercent}%${l2Rates.isPartner ? " Partner" : ""}) -> ${payment.nestedReferrerName}` : ""}`,
      createdAt: nowIso,
    });
    db.logs = db.logs.slice(0, 500);
    await writeLocalDb(db);
    return payment;
  });
}

export async function recordManualApprovedPayment(input: {
  targetUserId: string;
  planTier?: PlanTier;
  amountPkr: number;
  method: PaymentMethod;
  transactionId: string;
  days: number;
  creditReferrer: boolean;
  adminNote?: string;
  adminUser: Pick<SaaSUser, "id" | "username">;
}): Promise<PaymentRecord> {
  const user = await getUserById(input.targetUserId);
  if (!user) throw new Error("Target teacher not found.");
  const submitted = await submitPayment({
    user: input.creditReferrer
      ? user
      : { ...user, referredByUserId: null },
    planTier: input.planTier || "teacher_basic",
    amountPkr: input.amountPkr,
    method: input.method,
    senderAccount: "Admin Manual Entry",
    transactionId: input.transactionId || `MANUAL-${Date.now()}`,
    note: input.adminNote || "Recorded manually by Main Admin",
  });
  return reviewPayment({
    paymentId: submitted.id,
    action: "approve",
    adminNote: input.adminNote || "Manual Admin Activation",
    adminUser: input.adminUser,
    customDays: input.days,
  });
}

// ============================================================================
// REFERRAL PAYOUTS
// ============================================================================

export async function listPayouts(userId?: string): Promise<PayoutRecord[]> {
  if (getStorageMode() === "postgres") {
    await ensurePgReady();
    const res = userId
      ? await getPool().query(
          `SELECT * FROM saas_payouts WHERE user_id = $1 ORDER BY created_at DESC`,
          [userId]
        )
      : await getPool().query(
          `SELECT * FROM saas_payouts ORDER BY created_at DESC`
        );
    return res.rows.map(mapPgPayout);
  }
  return withLocalLock(async () => {
    const db = await readLocalDb();
    const list = userId
      ? db.payouts.filter((p) => p.userId === userId)
      : db.payouts;
    return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  });
}

export async function requestPayout(input: {
  user: SaaSUser;
  amountPkr: number;
  method: PaymentMethod;
  accountTitle: string;
  accountNumber: string;
}): Promise<PayoutRecord> {
  const amount = Math.round(input.amountPkr);
  if (amount <= 0) throw new Error("Withdrawal amount must be greater than 0.");
  if (amount > input.user.referralBalance) {
    throw new Error(
      `Insufficient referral balance. Available: Rs. ${input.user.referralBalance}.`
    );
  }
  if (!input.accountTitle.trim() || !input.accountNumber.trim()) {
    throw new Error("Please enter account title and account number.");
  }

  const now = new Date().toISOString();
  const record: PayoutRecord = {
    id: makeId("wdr"),
    userId: input.user.id,
    userName: input.user.fullName,
    userUsername: input.user.username,
    amountPkr: amount,
    method: input.method,
    accountTitle: input.accountTitle.trim(),
    accountNumber: input.accountNumber.trim(),
    status: "pending",
    transactionRef: "",
    adminNote: "",
    createdAt: now,
    processedAt: null,
  };

  if (getStorageMode() === "postgres") {
    await ensurePgReady();
    const pool = getPool();
    await pool.query(
      `UPDATE saas_users SET referral_balance = referral_balance - $1 WHERE id = $2 AND referral_balance >= $1`,
      [amount, input.user.id]
    );
    await pool.query(
      `INSERT INTO saas_payouts (
        id, user_id, user_name, user_username, amount_pkr, method,
        account_title, account_number, status, transaction_ref, admin_note, created_at, processed_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'pending','','',$9,NULL)`,
      [
        record.id,
        record.userId,
        record.userName,
        record.userUsername,
        record.amountPkr,
        record.method,
        record.accountTitle,
        record.accountNumber,
        record.createdAt,
      ]
    );
    await addActivityLog(
      input.user.id,
      input.user.username,
      "PAYOUT_REQUESTED",
      `Requested Rs.${amount} payout via ${input.method} (${record.accountNumber})`
    );
    return record;
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    const u = db.users.find((x) => x.id === input.user.id);
    if (!u || u.referralBalance < amount) {
      throw new Error("Insufficient referral balance.");
    }
    u.referralBalance -= amount;
    db.payouts.unshift(record);
    db.logs.unshift({
      id: makeId("log"),
      actorId: u.id,
      actorUsername: u.username,
      action: "PAYOUT_REQUESTED",
      details: `Requested Rs.${amount} payout via ${input.method} (${record.accountNumber})`,
      createdAt: now,
    });
    db.logs = db.logs.slice(0, 300);
    await writeLocalDb(db);
    return record;
  });
}

export async function processPayout(input: {
  payoutId: string;
  action: "paid" | "reject";
  transactionRef?: string;
  adminNote?: string;
  adminUser: Pick<SaaSUser, "id" | "username">;
}): Promise<PayoutRecord> {
  const now = new Date().toISOString();

  if (getStorageMode() === "postgres") {
    await ensurePgReady();
    const pool = getPool();
    const res = await pool.query(`SELECT * FROM saas_payouts WHERE id = $1`, [
      input.payoutId,
    ]);
    if (!res.rows[0]) throw new Error("Payout request not found.");
    const payout = mapPgPayout(res.rows[0]);
    if (payout.status !== "pending") {
      throw new Error(`Payout has already been ${payout.status}.`);
    }

    if (input.action === "reject") {
      // Refund balance back to user
      await pool.query(
        `UPDATE saas_users SET referral_balance = referral_balance + $1 WHERE id = $2`,
        [payout.amountPkr, payout.userId]
      );
      await pool.query(
        `UPDATE saas_payouts SET status='rejected', admin_note=$1, processed_at=$2 WHERE id=$3`,
        [input.adminNote || "", now, payout.id]
      );
      await addActivityLog(
        input.adminUser.id,
        input.adminUser.username,
        "PAYOUT_REJECTED",
        `Rejected & refunded Rs.${payout.amountPkr} payout for @${payout.userUsername}`
      );
      return {
        ...payout,
        status: "rejected",
        adminNote: input.adminNote || "",
        processedAt: now,
      };
    }

    await pool.query(
      `UPDATE saas_users SET total_referral_withdrawn = total_referral_withdrawn + $1 WHERE id = $2`,
      [payout.amountPkr, payout.userId]
    );
    await pool.query(
      `UPDATE saas_payouts SET status='paid', transaction_ref=$1, admin_note=$2, processed_at=$3 WHERE id=$4`,
      [input.transactionRef || "", input.adminNote || "", now, payout.id]
    );
    await addActivityLog(
      input.adminUser.id,
      input.adminUser.username,
      "PAYOUT_PAID",
      `Paid Rs.${payout.amountPkr} referral payout to @${payout.userUsername} (Ref: ${input.transactionRef || "N/A"})`
    );
    return {
      ...payout,
      status: "paid",
      transactionRef: input.transactionRef || "",
      adminNote: input.adminNote || "",
      processedAt: now,
    };
  }

  return withLocalLock(async () => {
    const db = await readLocalDb();
    const payout = db.payouts.find((p) => p.id === input.payoutId);
    if (!payout) throw new Error("Payout request not found.");
    if (payout.status !== "pending") {
      throw new Error(`Payout has already been ${payout.status}.`);
    }

    const u = db.users.find((x) => x.id === payout.userId);
    if (input.action === "reject") {
      if (u) u.referralBalance += payout.amountPkr;
      payout.status = "rejected";
      payout.adminNote = input.adminNote || "";
      payout.processedAt = now;
      db.logs.unshift({
        id: makeId("log"),
        actorId: input.adminUser.id,
        actorUsername: input.adminUser.username,
        action: "PAYOUT_REJECTED",
        details: `Rejected & refunded Rs.${payout.amountPkr} payout for @${payout.userUsername}`,
        createdAt: now,
      });
    } else {
      if (u) u.totalReferralWithdrawn += payout.amountPkr;
      payout.status = "paid";
      payout.transactionRef = input.transactionRef || "";
      payout.adminNote = input.adminNote || "";
      payout.processedAt = now;
      db.logs.unshift({
        id: makeId("log"),
        actorId: input.adminUser.id,
        actorUsername: input.adminUser.username,
        action: "PAYOUT_PAID",
        details: `Paid Rs.${payout.amountPkr} referral payout to @${payout.userUsername} (Ref: ${input.transactionRef || "N/A"})`,
        createdAt: now,
      });
    }
    db.logs = db.logs.slice(0, 300);
    await writeLocalDb(db);
    return payout;
  });
}

// ============================================================================
// TEACHER REFEREES & ADMIN ANALYTICS
// ============================================================================

export async function getRefereesForUser(
  userId: string
): Promise<{
  directReferees: RefereeSummary[];
  nestedReferees: RefereeSummary[];
}> {
  const [users, payments, settings] = await Promise.all([
    listAllUsers(),
    listPayments(),
    getSettings(),
  ]);

  const directUsers = users.filter((u) => u.referredByUserId === userId);
  const directById = new Map(directUsers.map((u) => [u.id, u]));

  const directReferees: RefereeSummary[] = directUsers.map((r) => {
    const pub = toPublicUser(r, settings);
    const approvedPays = payments.filter(
      (p) =>
        p.userId === r.id &&
        p.status === "approved" &&
        p.referrerUserId === userId
    );
    const commissionEarnedFromUser = approvedPays.reduce(
      (sum, p) => sum + p.referralCommissionPkr,
      0
    );
    return {
      id: r.id,
      fullName: r.fullName,
      username: r.username,
      schoolName: r.schoolName,
      phone: r.phone,
      level: 1,
      effectiveStatus: pub.effectiveStatus,
      papersGenerated: r.papersGenerated,
      commissionEarnedFromUser,
      paidCount: approvedPays.length,
      createdAt: r.createdAt,
    };
  });

  const nestedUsers = users.filter(
    (u) =>
      u.referredByUserId &&
      directById.has(u.referredByUserId) &&
      u.id !== userId
  );

  const nestedReferees: RefereeSummary[] = nestedUsers.map((r) => {
    const pub = toPublicUser(r, settings);
    const viaUser = r.referredByUserId
      ? directById.get(r.referredByUserId)
      : undefined;
    const approvedPays = payments.filter(
      (p) =>
        p.userId === r.id &&
        p.status === "approved" &&
        p.nestedReferrerUserId === userId
    );
    const commissionEarnedFromUser = approvedPays.reduce(
      (sum, p) => sum + (p.nestedReferralCommissionPkr || 0),
      0
    );
    return {
      id: r.id,
      fullName: r.fullName,
      username: r.username,
      schoolName: r.schoolName,
      phone: r.phone,
      level: 2,
      referredViaUsername: viaUser?.username,
      referredViaName: viaUser?.fullName,
      effectiveStatus: pub.effectiveStatus,
      papersGenerated: r.papersGenerated,
      commissionEarnedFromUser,
      paidCount: approvedPays.length,
      createdAt: r.createdAt,
    };
  });

  return { directReferees, nestedReferees };
}

export async function getAdminOverview(): Promise<{
  stats: AdminStats;
  users: PublicUser[];
  payments: PaymentRecord[];
  payouts: PayoutRecord[];
  settings: AppSettings;
  logs: ActivityLog[];
}> {
  const [rawUsers, payments, payouts, settings, logs] = await Promise.all([
    listAllUsers(),
    listPayments(),
    listPayouts(),
    getSettings(),
    listActivityLogs(120),
  ]);

  const users = rawUsers.map((u) => toPublicUser(u, settings));
  const teachers = users.filter((u) => u.role === "teacher");
  const partners = users.filter((u) => u.role === "partner");
  const nonAdmins = users.filter((u) => u.role !== "admin");

  const activeSubscriptions = nonAdmins.filter(
    (t) => t.effectiveStatus === "active"
  ).length;
  const trialUsers = nonAdmins.filter(
    (t) => t.effectiveStatus === "trial"
  ).length;
  const expiredOrSuspended = nonAdmins.filter(
    (t) => t.effectiveStatus === "expired" || t.effectiveStatus === "suspended"
  ).length;

  const approvedPayments = payments.filter((p) => p.status === "approved");
  const pendingPayments = payments.filter((p) => p.status === "pending").length;
  const grossRevenuePkr = approvedPayments.reduce((s, p) => s + p.amountPkr, 0);
  const totalCommissionsPkr = approvedPayments.reduce(
    (s, p) => s + p.referralCommissionPkr + (p.nestedReferralCommissionPkr || 0),
    0
  );

  const pendingPayoutsList = payouts.filter((p) => p.status === "pending");
  const paidPayoutsList = payouts.filter((p) => p.status === "paid");

  const stats: AdminStats = {
    totalTeachers: teachers.length,
    totalPartners: partners.length,
    activeSubscriptions,
    trialUsers,
    expiredOrSuspended,
    pendingPayments,
    pendingPayouts: pendingPayoutsList.length,
    grossRevenuePkr,
    totalCommissionsPkr,
    totalPayoutsPaidPkr: paidPayoutsList.reduce((s, p) => s + p.amountPkr, 0),
    pendingPayoutsPkr: pendingPayoutsList.reduce((s, p) => s + p.amountPkr, 0),
    netRevenuePkr: grossRevenuePkr - totalCommissionsPkr,
    totalPapersGenerated: users.reduce((s, u) => s + u.papersGenerated, 0),
    storageMode: getStorageMode(),
  };

  return { stats, users, payments, payouts, settings, logs };
}

