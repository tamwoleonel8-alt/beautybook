import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

export async function getSession() {
  const cookieStore = await cookies();
  const userId = cookieStore.get("beautybook_user")?.value;
  if (!userId) return null;
  return prisma.user.findUnique({ where: { id: userId } });
}
