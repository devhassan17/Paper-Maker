import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { setSessionCookie, toPublicUser } from "@/lib/auth";
import {
  createUser,
  getSettings,
  recordLoginEvent,
  recordUserLogin,
} from "@/lib/db";
import { extractRequestMeta } from "@/lib/requestMeta";

export async function POST(req: NextRequest) {
  await connection();
  const meta = extractRequestMeta(req);
  try {
    const body = (await req.json()) as {
      username?: string;
      email?: string;
      fullName?: string;
      phone?: string;
      schoolName?: string;
      password?: string;
      referralCode?: string;
    };

    const user = await createUser({
      username: body.username || "",
      email: body.email || "",
      fullName: body.fullName || "",
      phone: body.phone || "",
      schoolName: body.schoolName || "",
      password: body.password || "",
      referralCodeUsed: body.referralCode || "",
      role: "teacher",
      subscriptionStatus: "trial",
    });

    await recordUserLogin(user.id);
    await setSessionCookie(user);
    await recordLoginEvent({
      userId: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
      schoolName: user.schoolName,
      status: "success",
      reason: "New account signup",
      ...meta,
    });
    const settings = await getSettings();

    return NextResponse.json({
      user: toPublicUser(user, settings),
      settings,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Signup failed.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

