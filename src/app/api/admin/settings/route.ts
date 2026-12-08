import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { updateSettings, updateUserFields } from "@/lib/db";
import { requireAdminContext } from "@/lib/session";
import { AppSettings } from "@/types/saas";

export async function PATCH(req: NextRequest) {
  await connection();
  const ctx = await requireAdminContext();
  if (!ctx) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = (await req.json()) as Partial<AppSettings> & {
      adminUsername?: string;
      adminNewPassword?: string;
    };

    const settingsPatch: Partial<AppSettings> = {};
    if (body.accountPricePkr !== undefined)
      settingsPatch.accountPricePkr = Math.max(0, Number(body.accountPricePkr));
    if (body.teacherProPricePkr !== undefined)
      settingsPatch.teacherProPricePkr = Math.max(0, Number(body.teacherProPricePkr));
    if (body.academyStandardPricePkr !== undefined)
      settingsPatch.academyStandardPricePkr = Math.max(
        0,
        Number(body.academyStandardPricePkr)
      );
    if (body.academyEnterprisePricePkr !== undefined)
      settingsPatch.academyEnterprisePricePkr = Math.max(
        0,
        Number(body.academyEnterprisePricePkr)
      );
    if (body.teacherBasicDailyLimit !== undefined)
      settingsPatch.teacherBasicDailyLimit = Math.max(
        1,
        Number(body.teacherBasicDailyLimit)
      );
    if (body.teacherProDailyLimit !== undefined)
      settingsPatch.teacherProDailyLimit = Math.max(
        1,
        Number(body.teacherProDailyLimit)
      );
    if (body.academyStandardDailyLimit !== undefined)
      settingsPatch.academyStandardDailyLimit = Math.max(
        1,
        Number(body.academyStandardDailyLimit)
      );
    if (body.academyEnterpriseDailyLimit !== undefined)
      settingsPatch.academyEnterpriseDailyLimit = Math.max(
        1,
        Number(body.academyEnterpriseDailyLimit)
      );
    if (body.subscriptionDays !== undefined)
      settingsPatch.subscriptionDays = Math.max(1, Number(body.subscriptionDays));
    if (body.referralCommissionPercent !== undefined)
      settingsPatch.referralCommissionPercent = Math.min(
        100,
        Math.max(0, Number(body.referralCommissionPercent))
      );
    if (body.nestedReferralCommissionPercent !== undefined)
      settingsPatch.nestedReferralCommissionPercent = Math.min(
        100,
        Math.max(0, Number(body.nestedReferralCommissionPercent))
      );
    if (body.partnerReferralCommissionPercent !== undefined)
      settingsPatch.partnerReferralCommissionPercent = Math.min(
        100,
        Math.max(0, Number(body.partnerReferralCommissionPercent))
      );
    if (body.partnerNestedReferralCommissionPercent !== undefined)
      settingsPatch.partnerNestedReferralCommissionPercent = Math.min(
        100,
        Math.max(0, Number(body.partnerNestedReferralCommissionPercent))
      );
    if (body.freeTrialPapers !== undefined)
      settingsPatch.freeTrialPapers = Math.max(0, Number(body.freeTrialPapers));
    if (body.jazzCashTitle !== undefined)
      settingsPatch.jazzCashTitle = String(body.jazzCashTitle);
    if (body.jazzCashNumber !== undefined)
      settingsPatch.jazzCashNumber = String(body.jazzCashNumber);
    if (body.easyPaisaTitle !== undefined)
      settingsPatch.easyPaisaTitle = String(body.easyPaisaTitle);
    if (body.easyPaisaNumber !== undefined)
      settingsPatch.easyPaisaNumber = String(body.easyPaisaNumber);
    if (body.bankName !== undefined)
      settingsPatch.bankName = String(body.bankName);
    if (body.bankTitle !== undefined)
      settingsPatch.bankTitle = String(body.bankTitle);
    if (body.bankAccountIban !== undefined)
      settingsPatch.bankAccountIban = String(body.bankAccountIban);
    if (body.supportWhatsapp !== undefined)
      settingsPatch.supportWhatsapp = String(body.supportWhatsapp);
    if (body.announcementBanner !== undefined)
      settingsPatch.announcementBanner = String(body.announcementBanner);
    if (body.defaultGeminiModel !== undefined)
      settingsPatch.defaultGeminiModel = String(body.defaultGeminiModel);
    if (body.enabledServices && typeof body.enabledServices === "object") {
      settingsPatch.enabledServices = {
        aiHubEnabled: Boolean(body.enabledServices.aiHubEnabled),
        aiChatbot: Boolean(body.enabledServices.aiChatbot),
        aiVoiceCall: Boolean(body.enabledServices.aiVoiceCall),
        aiImageGenerator: Boolean(body.enabledServices.aiImageGenerator),
        aiVoiceNotes: Boolean(body.enabledServices.aiVoiceNotes),
        aiStickerGifMaker: Boolean(body.enabledServices.aiStickerGifMaker),
      };
    }

    const settings = await updateSettings(settingsPatch, ctx.user);

    // Optional Main Admin username/password update
    if (body.adminUsername?.trim() || body.adminNewPassword?.trim()) {
      await updateUserFields(ctx.user.id, {
        username: body.adminUsername?.trim() || undefined,
        password: body.adminNewPassword?.trim() || undefined,
      });
    }

    return NextResponse.json({ settings });
  } catch (err: unknown) {
    const msg =
      err instanceof Error ? err.message : "Failed to save settings.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

