import { NextResponse } from "next/server";
import { connection } from "next/server";
import { getAdminOverview } from "@/lib/db";
import { requireAdminContext } from "@/lib/session";

export async function GET() {
  await connection();
  const ctx = await requireAdminContext();
  if (!ctx) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const overview = await getAdminOverview();
  return NextResponse.json({
    admin: ctx.publicUser,
    ...overview,
  });
}

