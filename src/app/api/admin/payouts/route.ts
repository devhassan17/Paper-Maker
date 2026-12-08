import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { processPayout } from "@/lib/db";
import { requireAdminContext } from "@/lib/session";

export async function PATCH(req: NextRequest) {
  await connection();
  const ctx = await requireAdminContext();
  if (!ctx) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = (await req.json()) as {
      payoutId?: string;
      action?: "paid" | "reject";
      transactionRef?: string;
      adminNote?: string;
    };

    if (!body.payoutId || !body.action) {
      return NextResponse.json(
        { error: "payoutId and action (paid/reject) are required." },
        { status: 400 }
      );
    }

    const payout = await processPayout({
      payoutId: body.payoutId,
      action: body.action,
      transactionRef: body.transactionRef || "",
      adminNote: body.adminNote || "",
      adminUser: ctx.user,
    });

    return NextResponse.json({ payout });
  } catch (err: unknown) {
    const msg =
      err instanceof Error ? err.message : "Failed to process payout.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

