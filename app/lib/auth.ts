import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { verifySessionToken } from "@/app/lib/session";

export async function getSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get("beautybook_session")?.value;
  const userId = token ? verifySessionToken(token) : null;
  if (!userId) return null;
  return prisma.user.findUnique({ where: { id: userId } });
}
