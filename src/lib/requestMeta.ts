import { NextRequest } from "next/server";

export function extractRequestMeta(req: NextRequest): {
  ipAddress: string;
  userAgent: string;
} {
  const xff = req.headers.get("x-forwarded-for");
  const realIp = req.headers.get("x-real-ip");
  const ipAddress =
    (xff ? xff.split(",")[0]?.trim() : "") || realIp?.trim() || "127.0.0.1";

  const rawUa = (req.headers.get("user-agent") || "").trim();
  const userAgent = summarizeUserAgent(rawUa);

  return { ipAddress, userAgent };
}

function summarizeUserAgent(ua: string): string {
  if (!ua) return "Unknown Device";
  let browser = "Browser";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/OPR\/|Opera/i.test(ua)) browser = "Opera";
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = "Chrome";
  else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) browser = "Safari";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/curl\//i.test(ua)) browser = "curl / API";

  let os = "Unknown OS";
  if (/Android/i.test(ua)) os = "Android";
  else if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Windows NT/i.test(ua)) os = "Windows";
  else if (/Mac OS X|Macintosh/i.test(ua)) os = "macOS";
  else if (/Linux/i.test(ua)) os = "Linux";

  return `${browser} on ${os}`;
}

