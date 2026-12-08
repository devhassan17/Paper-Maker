import { connection, NextResponse } from "next/server";
import { getStorageMode } from "@/lib/db";

export async function GET() {
  await connection();
  const serverKeyConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
  const storageMode = getStorageMode();
  return NextResponse.json({ serverKeyConfigured, storageMode });
}
