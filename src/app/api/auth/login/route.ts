import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { setSessionCookie, toPublicUser, verifyPassword } from "@/lib/auth";
import {
  addActivityLog,
  getSettings,
  getUserByUsernameOrEmail,
  recordUserLogin,
} from "@/lib/db";

export async function POST(req: NextRequest) {
  await connection();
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
      return NextResponse.json(
        { error: "Invalid username or password." },
        { status: 401 }
      );
    }

    if (user.subscriptionStatus === "suspended" && user.role !== "admin") {
      return NextResponse.json(
        { error: "Your account has been suspended. Please contact the administrator." },
        { status: 403 }
      );
    }

    await recordUserLogin(user.id);
    await setSessionCookie(user);
    await addActivityLog(user.id, user.username, "USER_LOGIN", `Logged in (${user.role})`);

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

