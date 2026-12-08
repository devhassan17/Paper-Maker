import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { toPublicUser, verifyPassword } from "@/lib/auth";
import { getSettings, updateUserFields } from "@/lib/db";
import { getAuthenticatedContext } from "@/lib/session";

export async function GET() {
  await connection();
  const [ctx, settings] = await Promise.all([
    getAuthenticatedContext(),
    getSettings(),
  ]);

  if (!ctx) {
    return NextResponse.json({
      authenticated: false,
      user: null,
      settings: {
        accountPricePkr: settings.accountPricePkr,
        teacherProPricePkr: settings.teacherProPricePkr,
        academyStandardPricePkr: settings.academyStandardPricePkr,
        academyEnterprisePricePkr: settings.academyEnterprisePricePkr,
        teacherBasicDailyLimit: settings.teacherBasicDailyLimit,
        teacherProDailyLimit: settings.teacherProDailyLimit,
        academyStandardDailyLimit: settings.academyStandardDailyLimit,
        academyEnterpriseDailyLimit: settings.academyEnterpriseDailyLimit,
        subscriptionDays: settings.subscriptionDays,
        referralCommissionPercent: settings.referralCommissionPercent,
        nestedReferralCommissionPercent: settings.nestedReferralCommissionPercent,
        partnerReferralCommissionPercent:
          settings.partnerReferralCommissionPercent,
        partnerNestedReferralCommissionPercent:
          settings.partnerNestedReferralCommissionPercent,
        freeTrialPapers: settings.freeTrialPapers,
        supportWhatsapp: settings.supportWhatsapp,
        announcementBanner: settings.announcementBanner,
        enabledServices: settings.enabledServices,
      },
    });
  }

  return NextResponse.json({
    authenticated: true,
    user: ctx.publicUser,
    settings: ctx.settings,
  });
}

export async function PATCH(req: NextRequest) {
  await connection();
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      fullName?: string;
      phone?: string;
      schoolName?: string;
      email?: string;
      currentPassword?: string;
      newPassword?: string;
    };

    const patch: Parameters<typeof updateUserFields>[1] = {};
    if (body.fullName !== undefined) patch.fullName = body.fullName;
    if (body.phone !== undefined) patch.phone = body.phone;
    if (body.schoolName !== undefined) patch.schoolName = body.schoolName;
    if (body.email !== undefined) patch.email = body.email;

    if (body.newPassword) {
      if (
        !body.currentPassword ||
        !verifyPassword(body.currentPassword, ctx.user.passwordHash)
      ) {
        return NextResponse.json(
          { error: "Current password is incorrect." },
          { status: 400 }
        );
      }
      if (body.newPassword.length < 6) {
        return NextResponse.json(
          { error: "New password must be at least 6 characters." },
          { status: 400 }
        );
      }
      patch.password = body.newPassword;
    }

    const updated = await updateUserFields(ctx.user.id, patch);
    return NextResponse.json({
      user: toPublicUser(updated, ctx.settings),
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to update profile.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

