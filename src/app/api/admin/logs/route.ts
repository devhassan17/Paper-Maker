import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import {
  getGeneratedPaperLogById,
  listActivityLogs,
  listGeneratedPaperLogs,
  listLoginLogs,
} from "@/lib/db";
import { requireAdminContext } from "@/lib/session";

export async function GET(req: NextRequest) {
  await connection();
  const ctx = await requireAdminContext();
  if (!ctx) {
    return NextResponse.json(
      { error: "Admin access required." },
      { status: 403 }
    );
  }

  const paperLogId = req.nextUrl.searchParams.get("paperLogId");
  if (paperLogId) {
    const fullPaper = await getGeneratedPaperLogById(paperLogId);
    if (!fullPaper) {
      return NextResponse.json(
        { error: "Paper log not found." },
        { status: 404 }
      );
    }
    return NextResponse.json({ paperLog: fullPaper });
  }

  const [loginLogs, paperLogs, activityLogs] = await Promise.all([
    listLoginLogs(300),
    listGeneratedPaperLogs(300),
    listActivityLogs(300),
  ]);

  const todayPrefix = new Date().toISOString().slice(0, 10);
  const loginsToday = loginLogs.filter(
    (l) => l.status === "success" && l.createdAt.startsWith(todayPrefix)
  ).length;
  const failedLogins = loginLogs.filter((l) => l.status === "failed").length;
  const papersToday = paperLogs.filter((p) =>
    p.createdAt.startsWith(todayPrefix)
  ).length;

  // Most generated subject
  const subjectCounts = new Map<string, number>();
  for (const p of paperLogs) {
    const key = `${p.className} ${p.subject}`.trim();
    subjectCounts.set(key, (subjectCounts.get(key) || 0) + 1);
  }
  let topSubject = "—";
  let topCount = 0;
  for (const [k, v] of subjectCounts.entries()) {
    if (v > topCount) {
      topCount = v;
      topSubject = k;
    }
  }

  return NextResponse.json({
    admin: ctx.publicUser,
    summary: {
      totalLogins: loginLogs.length,
      loginsToday,
      failedLogins,
      totalPapersLogged: paperLogs.length,
      papersToday,
      topSubject: topCount > 0 ? `${topSubject} (${topCount})` : "—",
      totalActivityEvents: activityLogs.length,
    },
    loginLogs,
    paperLogs,
    activityLogs,
  });
}

