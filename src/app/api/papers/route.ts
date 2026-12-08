import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import {
  deleteGeneratedPaperLog,
  getGeneratedPaperLogById,
  listGeneratedPaperLogs,
  listGeneratedPaperLogsForUser,
} from "@/lib/db";
import { getAuthenticatedContext } from "@/lib/session";

export async function GET(req: NextRequest) {
  await connection();
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const id = req.nextUrl.searchParams.get("id");
  if (id) {
    const full = await getGeneratedPaperLogById(id);
    if (!full) {
      return NextResponse.json({ error: "Paper not found." }, { status: 404 });
    }
    if (ctx.user.role !== "admin" && full.userId !== ctx.user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return NextResponse.json({ paper: full });
  }

  const mineOnly = req.nextUrl.searchParams.get("mine") === "1";
  const papers =
    ctx.user.role === "admin" && !mineOnly
      ? await listGeneratedPaperLogs(400)
      : await listGeneratedPaperLogsForUser(ctx.user.id, 300);

  return NextResponse.json({
    user: ctx.publicUser,
    papers,
  });
}

export async function DELETE(req: NextRequest) {
  await connection();
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const id = req.nextUrl.searchParams.get("id") || "";
  if (!id) {
    return NextResponse.json({ error: "id is required." }, { status: 400 });
  }

  const deleted = await deleteGeneratedPaperLog(id, ctx.user);
  if (!deleted) {
    return NextResponse.json(
      { error: "Paper not found or not allowed." },
      { status: 404 }
    );
  }

  return NextResponse.json({ ok: true });
}

