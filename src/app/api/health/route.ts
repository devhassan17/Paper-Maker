import { connection, NextResponse } from "next/server";

export async function GET() {
  await connection();
  const serverKeyConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
  return NextResponse.json({ serverKeyConfigured });
}
