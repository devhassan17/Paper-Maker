import { connection } from "next/server";
import { getSessionPayload, toPublicUser } from "./auth";
import { getSettings, getUserById } from "./db";
import { AppSettings, PublicUser, SaaSUser } from "@/types/saas";

export async function getAuthenticatedContext(): Promise<{
  user: SaaSUser;
  publicUser: PublicUser;
  settings: AppSettings;
} | null> {
  await connection();
  const payload = await getSessionPayload();
  if (!payload) return null;

  const [user, settings] = await Promise.all([
    getUserById(payload.uid),
    getSettings(),
  ]);
  if (!user) return null;

  return {
    user,
    publicUser: toPublicUser(user, settings),
    settings,
  };
}

export async function requireAdminContext(): Promise<{
  user: SaaSUser;
  publicUser: PublicUser;
  settings: AppSettings;
} | null> {
  const ctx = await getAuthenticatedContext();
  if (!ctx || ctx.user.role !== "admin") return null;
  return ctx;
}

