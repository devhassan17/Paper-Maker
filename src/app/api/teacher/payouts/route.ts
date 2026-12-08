import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { requestPayout } from "@/lib/db";
import { getAuthenticatedContext } from "@/lib/session";
import { PaymentMethod } from "@/types/saas";

const ALLOWED_METHODS: PaymentMethod[] = [
  "JazzCash",
  "EasyPaisa",
  "Bank Transfer",
];

export async function POST(req: NextRequest) {
  await connection();
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      amountPkr?: number;
      method?: PaymentMethod;
      accountTitle?: string;
      accountNumber?: string;
    };

    const method: PaymentMethod = ALLOWED_METHODS.includes(
      body.method as PaymentMethod
    )
      ? (body.method as PaymentMethod)
      : "JazzCash";

    const payout = await requestPayout({
      user: ctx.user,
      amountPkr: Number(body.amountPkr || 0),
      method,
      accountTitle: body.accountTitle || "",
      accountNumber: body.accountNumber || "",
    });

    return NextResponse.json({ payout });
  } catch (err: unknown) {
    const msg =
      err instanceof Error ? err.message : "Failed to request payout.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

