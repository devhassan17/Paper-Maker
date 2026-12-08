import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { setSessionCookie, toPublicUser, verifyPassword } from "@/lib/auth";
import {
  addActivityLog,
  getSettings,
  getUserByUsernameOrEmail,
  recordLoginEvent,
  recordUserLogin,
} from "@/lib/db";
import { extractRequestMeta } from "@/lib/requestMeta";

export async function POST(req: NextRequest) {
  await connection();
  const meta = extractRequestMeta(req);
  try {
    const body = (await req.json()) as {
      identifier?: string;
      password?: string;
    };
    const identifier = (body.identifier || "").trim();
    const password = body.password || "";

    if (!identifier || !password) {
      return NextResponse.json(
        { error: "Please enter your username/email and password." },
        { status: 400 }
      );
    }

    const user = await getUserByUsernameOrEmail(identifier);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      await recordLoginEvent({
        userId: user?.id ?? null,
        username: user?.username || identifier.toLowerCase(),
        fullName: user?.fullName || "",
        role: user?.role || "unknown",
        schoolName: user?.schoolName || "",
        status: "failed",
        reason: user ? "Incorrect password" : "Account not found",
        ...meta,
      });
      await addActivityLog(
        user?.id ?? null,
        user?.username || identifier.toLowerCase(),
        "LOGIN_FAILED",
        user ? "Failed login (incorrect password)" : `Failed login (unknown identifier: ${identifier})`,
        meta
      );
      return NextResponse.json(
        { error: "Invalid username or password." },
        { status: 401 }
      );
    }

    if (user.subscriptionStatus === "suspended" && user.role !== "admin") {
      await recordLoginEvent({
        userId: user.id,
        username: user.username,
        fullName: user.fullName,
        role: user.role,
        schoolName: user.schoolName,
        status: "failed",
        reason: "Account suspended",
        ...meta,
      });
      await addActivityLog(
        user.id,
        user.username,
        "LOGIN_BLOCKED",
        "Blocked login attempt (account suspended)",
        meta
      );
      return NextResponse.json(
        { error: "Your account has been suspended. Please contact the administrator." },
        { status: 403 }
      );
    }

    await recordUserLogin(user.id);
    await setSessionCookie(user);
    await recordLoginEvent({
      userId: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
      schoolName: user.schoolName,
      status: "success",
      ...meta,
    });
    await addActivityLog(
      user.id,
      user.username,
      "USER_LOGIN",
      `Logged in (${user.role}) via ${meta.userAgent}`,
      meta
    );

    const settings = await getSettings();
    return NextResponse.json({
      user: toPublicUser(user, settings),
      settings,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Login failed.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

