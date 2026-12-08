import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { submitPayment } from "@/lib/db";
import { getPlanByTier, isValidPaidPlanTier } from "@/lib/plans";
import { getAuthenticatedContext } from "@/lib/session";
import { PaymentMethod, PlanTier } from "@/types/saas";

const ALLOWED_METHODS: PaymentMethod[] = [
  "JazzCash",
  "EasyPaisa",
  "Bank Transfer",
  "Cash / Manual",
];

export async function POST(req: NextRequest) {
  await connection();
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      planTier?: string;
      method?: PaymentMethod;
      senderAccount?: string;
      transactionId?: string;
      receiptImage?: string;
      note?: string;
    };

    const planTier: PlanTier =
      body.planTier && isValidPaidPlanTier(body.planTier)
        ? body.planTier
        : "teacher_basic";
    const planDef = getPlanByTier(planTier, ctx.settings);

    const method: PaymentMethod = ALLOWED_METHODS.includes(
      body.method as PaymentMethod
    )
      ? (body.method as PaymentMethod)
      : "JazzCash";

    const payment = await submitPayment({
      user: ctx.user,
      planTier,
      amountPkr: planDef.pricePkr,
      method,
      senderAccount: body.senderAccount || ctx.user.phone || "",
      transactionId: body.transactionId || "",
      receiptImage: body.receiptImage || "",
      note: body.note || "",
    });

    return NextResponse.json({ payment });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to submit payment.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

