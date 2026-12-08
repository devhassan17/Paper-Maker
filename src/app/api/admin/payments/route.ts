import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { recordManualApprovedPayment, reviewPayment } from "@/lib/db";
import { requireAdminContext } from "@/lib/session";
import { PaymentMethod, PlanTier } from "@/types/saas";

export async function PATCH(req: NextRequest) {
  await connection();
  const ctx = await requireAdminContext();
  if (!ctx) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = (await req.json()) as {
      paymentId?: string;
      action?: "approve" | "reject";
      adminNote?: string;
      customDays?: number;
    };

    if (!body.paymentId || !body.action) {
      return NextResponse.json(
        { error: "paymentId and action (approve/reject) are required." },
        { status: 400 }
      );
    }

    const payment = await reviewPayment({
      paymentId: body.paymentId,
      action: body.action,
      adminNote: body.adminNote || "",
      adminUser: ctx.user,
      customDays: body.customDays,
    });

    return NextResponse.json({ payment });
  } catch (err: unknown) {
    const msg =
      err instanceof Error ? err.message : "Failed to process payment.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

export async function POST(req: NextRequest) {
  await connection();
  const ctx = await requireAdminContext();
  if (!ctx) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = (await req.json()) as {
      targetUserId?: string;
      planTier?: PlanTier;
      amountPkr?: number;
      method?: PaymentMethod;
      transactionId?: string;
      days?: number;
      creditReferrer?: boolean;
      adminNote?: string;
    };

    if (!body.targetUserId) {
      return NextResponse.json(
        { error: "Please select a teacher." },
        { status: 400 }
      );
    }

    const payment = await recordManualApprovedPayment({
      targetUserId: body.targetUserId,
      planTier: body.planTier || "teacher_basic",
      amountPkr: Number(body.amountPkr || ctx.settings.accountPricePkr),
      method: body.method || "Cash / Manual",
      transactionId: body.transactionId || `MANUAL-${Date.now()}`,
      days: Number(body.days || ctx.settings.subscriptionDays),
      creditReferrer: body.creditReferrer !== false,
      adminNote: body.adminNote || "Manual Admin Payment",
      adminUser: ctx.user,
    });

    return NextResponse.json({ payment });
  } catch (err: unknown) {
    const msg =
      err instanceof Error ? err.message : "Failed to record manual payment.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

