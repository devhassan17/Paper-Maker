import { NextResponse } from "next/server";
import { connection } from "next/server";
import {
  getRefereesForUser,
  listPayments,
  listPayouts,
} from "@/lib/db";
import { getAuthenticatedContext } from "@/lib/session";

export async function GET() {
  await connection();
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [{ directReferees, nestedReferees }, payments, payouts] =
    await Promise.all([
      getRefereesForUser(ctx.user.id),
      listPayments(ctx.user.id),
      listPayouts(ctx.user.id),
    ]);

  return NextResponse.json({
    user: ctx.publicUser,
    settings: ctx.settings,
    referees: directReferees,
    nestedReferees,
    payments,
    payouts,
  });
}

