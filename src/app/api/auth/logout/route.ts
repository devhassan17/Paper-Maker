import { NextResponse } from "next/server";
import { connection } from "next/server";
import { clearSessionCookie } from "@/lib/auth";

export async function POST() {
  await connection();
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}

