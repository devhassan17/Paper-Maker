import { AppSettings, PlanTier } from "@/types/saas";

export interface PlanDefinition {
  tier: PlanTier;
  name: string;
  shortName: string;
  audience: "Free Trial" | "Individual Teacher" | "Academy / School";
  pricePkr: number;
  dailyLimit: number;
  totalTrialPapers?: number;
  hasCustomDesign: boolean;
  popular?: boolean;
  badge?: string;
  description: string;
  features: string[];
}

/** Returns YYYY-MM-DD in Pakistan Standard Time (UTC+5) */
export function getPakistanDateString(date = new Date()): string {
  const pktMs = date.getTime() + 5 * 60 * 60 * 1000;
  return new Date(pktMs).toISOString().slice(0, 10);
}

export function getPlanCatalog(settings: AppSettings): PlanDefinition[] {
  const commissionPct = settings.referralCommissionPercent;
  const days = settings.subscriptionDays;

  return [
    {
      tier: "free",
      name: "Free Signup",
      shortName: "Free Trial",
      audience: "Free Trial",
      pricePkr: 0,
      dailyLimit: settings.freeTrialPapers,
      totalTrialPapers: settings.freeTrialPapers,
      hasCustomDesign: false,
      description: `Test all features with ${settings.freeTrialPapers} free AI papers upon signup.`,
      features: [
        `${settings.freeTrialPapers} Free AI Exam Papers (one-time trial)`,
        "9th–12th New PECTAA Books & Smart Syllabus (ALP)",
        "English, Urdu (Nastaliq) & Bilingual modes",
        "Instant A4 PDF + Separate Answer Key",
        `Personal Referral Code (${commissionPct}% commission)`,
      ],
    },
    {
      tier: "teacher_basic",
      name: "Individual Teacher",
      shortName: "Teacher",
      audience: "Individual Teacher",
      pricePkr: settings.accountPricePkr,
      dailyLimit: settings.teacherBasicDailyLimit,
      hasCustomDesign: false,
      popular: true,
      badge: "Most Popular",
      description: "Best for individual school & home-tuition teachers.",
      features: [
        `${settings.teacherBasicDailyLimit} AI Exam Papers / Day (${days} days)`,
        "All Punjab Boards (9th–12th + 6th–8th + Arts)",
        "Full English B & Urdu B Syllabus Checklists",
        "Paper Saver & 2 Copies / A4 Cost-Saver PDF",
        `Earn ${commissionPct}% (Rs. ${Math.round((settings.accountPricePkr * commissionPct) / 100).toLocaleString()}+) per referral`,
      ],
    },
    {
      tier: "teacher_pro",
      name: "Teacher Premium",
      shortName: "Teacher Pro",
      audience: "Individual Teacher",
      pricePkr: settings.teacherProPricePkr,
      dailyLimit: settings.teacherProDailyLimit,
      hasCustomDesign: false,
      badge: "2× Daily Limit",
      description: "For busy teachers running multiple classes & test series.",
      features: [
        `${settings.teacherProDailyLimit} AI Exam Papers / Day (${days} days)`,
        "Everything in Individual Teacher Plan",
        "Unlimited Single-Question AI Regeneration",
        "Saved Papers History & Instant Re-print",
        `Earn ${commissionPct}% referral commission on all tiers`,
      ],
    },
    {
      tier: "academy_standard",
      name: "Academy / School",
      shortName: "Academy",
      audience: "Academy / School",
      pricePkr: settings.academyStandardPricePkr,
      dailyLimit: settings.academyStandardDailyLimit,
      hasCustomDesign: true,
      badge: "Own Paper Design",
      description: "For academies & schools wanting their own branded exam design.",
      features: [
        `${settings.academyStandardDailyLimit} AI Exam Papers / Day (${days} days)`,
        "Custom Branded Test Paper Design & Header Styles",
        "Custom School/Academy Logo Watermark & Tagline",
        "All 9th–12th Science, ICS & Arts Subjects + ALP",
        "Priority WhatsApp Support for Academy Setup",
      ],
    },
    {
      tier: "academy_enterprise",
      name: "Academy / School Pro",
      shortName: "Academy Pro",
      audience: "Academy / School",
      pricePkr: settings.academyEnterprisePricePkr,
      dailyLimit: settings.academyEnterpriseDailyLimit,
      hasCustomDesign: true,
      badge: "High Volume",
      description: "Built for large academies, school campuses & test-session hubs.",
      features: [
        `${settings.academyEnterpriseDailyLimit} AI Exam Papers / Day (${days} days)`,
        "Custom Branded Test Paper Design & Logo Watermark",
        "Full Campus Test Series & Daily Exam Generation",
        "2-on-1 A4 Bulk Printing + Separate Answer Keys",
        "Dedicated Priority Support & Custom Onboarding",
      ],
    },
  ];
}

export function getPaidPlans(settings: AppSettings): PlanDefinition[] {
  return getPlanCatalog(settings).filter((p) => p.tier !== "free");
}

export function getPlanByTier(
  tier: PlanTier,
  settings: AppSettings
): PlanDefinition {
  const catalog = getPlanCatalog(settings);
  return catalog.find((p) => p.tier === tier) || catalog[1];
}

export function isValidPaidPlanTier(tier: string): tier is PlanTier {
  return (
    tier === "teacher_basic" ||
    tier === "teacher_pro" ||
    tier === "academy_standard" ||
    tier === "academy_enterprise"
  );
}

