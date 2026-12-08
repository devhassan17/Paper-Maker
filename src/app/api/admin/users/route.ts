import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { toPublicUser } from "@/lib/auth";
import {
  addActivityLog,
  createUser,
  deleteUserById,
  getUserById,
  updateUserFields,
} from "@/lib/db";
import { requireAdminContext } from "@/lib/session";
import { PlanTier, SubscriptionStatus, UserRole } from "@/types/saas";

export async function POST(req: NextRequest) {
  await connection();
  const ctx = await requireAdminContext();
  if (!ctx) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = (await req.json()) as {
      username?: string;
      email?: string;
      fullName?: string;
      phone?: string;
      schoolName?: string;
      password?: string;
      referralCodeUsed?: string;
      role?: UserRole;
      subscriptionStatus?: SubscriptionStatus;
      planTier?: PlanTier;
      subscriptionDays?: number;
      notes?: string;
    };

    const user = await createUser({
      username: body.username || "",
      email: body.email || "",
      fullName: body.fullName || "",
      phone: body.phone || "",
      schoolName: body.schoolName || "",
      password: body.password || "",
      referralCodeUsed: body.referralCodeUsed || "",
      role: body.role || "teacher",
      subscriptionStatus: body.subscriptionStatus || "trial",
      planTier: body.planTier,
      subscriptionDays: body.subscriptionDays || ctx.settings.subscriptionDays,
      notes: body.notes || "",
    });

    await addActivityLog(
      ctx.user.id,
      ctx.user.username,
      "ADMIN_CREATED_USER",
      `Created user @${user.username} (${user.role}, ${user.subscriptionStatus})`
    );

    return NextResponse.json({ user: toPublicUser(user, ctx.settings) });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to create user.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  await connection();
  const ctx = await requireAdminContext();
  if (!ctx) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = (await req.json()) as {
      userId?: string;
      quickAction?:
        | "activate_30d"
        | "suspend"
        | "unsuspend"
        | "make_partner"
        | "remove_partner";
      username?: string;
      email?: string;
      fullName?: string;
      phone?: string;
      schoolName?: string;
      role?: UserRole;
      password?: string;
      referralCode?: string;
      subscriptionStatus?: SubscriptionStatus;
      planTier?: PlanTier;
      subscriptionEndsAt?: string | null;
      trialLimitOverride?: number | null;
      dailyLimitOverride?: number | null;
      referralBalance?: number;
      totalReferralEarned?: number;
      notes?: string;
    };

    if (!body.userId) {
      return NextResponse.json({ error: "userId is required." }, { status: 400 });
    }

    const target = await getUserById(body.userId);
    if (!target) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    if (body.quickAction === "activate_30d") {
      const days = ctx.settings.subscriptionDays;
      const nowMs = Date.now();
      const existingEndMs = target.subscriptionEndsAt
        ? new Date(target.subscriptionEndsAt).getTime()
        : 0;
      const baseMs = existingEndMs > nowMs ? existingEndMs : nowMs;
      const updated = await updateUserFields(target.id, {
        subscriptionStatus: "active",
        planTier:
          target.planTier && target.planTier !== "free"
            ? target.planTier
            : "teacher_basic",
        subscriptionStartsAt:
          target.subscriptionStartsAt && existingEndMs > nowMs
            ? target.subscriptionStartsAt
            : new Date().toISOString(),
        subscriptionEndsAt: new Date(
          baseMs + days * 24 * 60 * 60 * 1000
        ).toISOString(),
      });
      await addActivityLog(
        ctx.user.id,
        ctx.user.username,
        "ADMIN_ACTIVATED_USER",
        `Activated/extended @${target.username} for +${days} days`
      );
      return NextResponse.json({ user: toPublicUser(updated, ctx.settings) });
    }

    if (body.quickAction === "suspend") {
      if (target.id === ctx.user.id) {
        return NextResponse.json(
          { error: "Cannot suspend your own Main Admin account." },
          { status: 400 }
        );
      }
      const updated = await updateUserFields(target.id, {
        subscriptionStatus: "suspended",
      });
      await addActivityLog(
        ctx.user.id,
        ctx.user.username,
        "ADMIN_SUSPENDED_USER",
        `Suspended @${target.username}`
      );
      return NextResponse.json({ user: toPublicUser(updated, ctx.settings) });
    }

    if (body.quickAction === "make_partner") {
      if (target.role === "admin") {
        return NextResponse.json(
          { error: "Cannot change Main Admin account to Partner." },
          { status: 400 }
        );
      }
      const updated = await updateUserFields(target.id, {
        role: "partner",
      });
      await addActivityLog(
        ctx.user.id,
        ctx.user.username,
        "ADMIN_PROMOTED_PARTNER",
        `Promoted @${target.username} to Partner (${ctx.settings.partnerReferralCommissionPercent ?? 50}% Direct + ${ctx.settings.partnerNestedReferralCommissionPercent ?? 10}% Nested)`
      );
      return NextResponse.json({ user: toPublicUser(updated, ctx.settings) });
    }

    if (body.quickAction === "remove_partner") {
      if (target.role !== "partner") {
        return NextResponse.json(
          { error: "User is not currently a Partner." },
          { status: 400 }
        );
      }
      const updated = await updateUserFields(target.id, {
        role: "teacher",
      });
      await addActivityLog(
        ctx.user.id,
        ctx.user.username,
        "ADMIN_REMOVED_PARTNER",
        `Changed @${target.username} from Partner back to Teacher`
      );
      return NextResponse.json({ user: toPublicUser(updated, ctx.settings) });
    }

    if (body.quickAction === "unsuspend") {
      const endMs = target.subscriptionEndsAt
        ? new Date(target.subscriptionEndsAt).getTime()
        : 0;
      const nextStatus: SubscriptionStatus =
        endMs > Date.now() ? "active" : "trial";
      const updated = await updateUserFields(target.id, {
        subscriptionStatus: nextStatus,
      });
      await addActivityLog(
        ctx.user.id,
        ctx.user.username,
        "ADMIN_UNSUSPENDED_USER",
        `Unsuspended @${target.username} -> ${nextStatus}`
      );
      return NextResponse.json({ user: toPublicUser(updated, ctx.settings) });
    }

    const updated = await updateUserFields(target.id, {
      username: body.username,
      email: body.email,
      fullName: body.fullName,
      phone: body.phone,
      schoolName: body.schoolName,
      role: body.role,
      password: body.password,
      referralCode: body.referralCode,
      subscriptionStatus: body.subscriptionStatus,
      planTier: body.planTier,
      subscriptionEndsAt: body.subscriptionEndsAt,
      trialLimitOverride: body.trialLimitOverride,
      dailyLimitOverride: body.dailyLimitOverride,
      referralBalance: body.referralBalance,
      totalReferralEarned: body.totalReferralEarned,
      notes: body.notes,
    });

    await addActivityLog(
      ctx.user.id,
      ctx.user.username,
      "ADMIN_UPDATED_USER",
      `Edited profile/plan for @${updated.username}${body.password ? " (password reset)" : ""}`
    );

    return NextResponse.json({ user: toPublicUser(updated, ctx.settings) });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to update user.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  await connection();
  const ctx = await requireAdminContext();
  if (!ctx) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const userId = req.nextUrl.searchParams.get("userId") || "";
  if (!userId) {
    return NextResponse.json({ error: "userId is required." }, { status: 400 });
  }
  if (userId === ctx.user.id) {
    return NextResponse.json(
      { error: "You cannot delete your own Main Admin account." },
      { status: 400 }
    );
  }

  const target = await getUserById(userId);
  if (!target) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  await deleteUserById(userId);
  await addActivityLog(
    ctx.user.id,
    ctx.user.username,
    "ADMIN_DELETED_USER",
    `Deleted user @${target.username} (${target.fullName})`
  );

  return NextResponse.json({ ok: true });
}

