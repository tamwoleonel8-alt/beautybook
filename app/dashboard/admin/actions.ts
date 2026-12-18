"use server";

import { Role } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getSession } from "@/app/lib/auth";
import { prisma } from "@/lib/prisma";

const salonIdSchema = z.string().trim().min(1);
const rejectionSchema = z.object({
  salonId: salonIdSchema,
  reason: z.string().trim().min(10).max(1000),
});

async function requireAdmin() {
  const user = await getSession();
  if (!user) redirect("/login");
  if (user.role !== Role.ADMIN) {
    redirect(`/dashboard/${user.role === Role.PROFESSIONAL ? "pro" : "client"}`);
  }
  return user;
}

function refreshSalonListings(slug: string) {
  revalidatePath("/dashboard/admin");
  revalidatePath("/dashboard/admin/salons");
  revalidatePath("/dashboard/pro");
  revalidatePath("/");
  revalidatePath("/discover");
  revalidatePath(`/salons/${slug}`);
}

export async function approveSalon(formData: FormData) {
  await requireAdmin();
  const parsedSalonId = salonIdSchema.safeParse(formData.get("salonId"));
  if (!parsedSalonId.success) redirect("/dashboard/admin/salons?error=invalid");

  const salon = await prisma.salon.findUnique({
    where: { id: parsedSalonId.data },
    select: { id: true, slug: true },
  });
  if (!salon) redirect("/dashboard/admin/salons?error=not-found");

  await prisma.salon.update({
    where: { id: salon.id },
    data: { verified: true, moderationReason: null, reviewedAt: new Date() },
  });
  const owner = await prisma.salon.findUnique({ where: { id: salon.id }, select: { ownerId: true } });
  if (owner) {
    await prisma.notification.create({
      data: {
        userId: owner.ownerId,
        title: "Salon approuvé",
        message: "Votre salon a été approuvé et est maintenant visible dans BeautyBook.",
      },
    });
  }

  refreshSalonListings(salon.slug);
  redirect("/dashboard/admin/salons?status=pending&approved=1");
}

export async function rejectSalon(formData: FormData) {
  await requireAdmin();
  const parsed = rejectionSchema.safeParse({
    salonId: formData.get("salonId"),
    reason: formData.get("reason"),
  });
  if (!parsed.success) redirect("/dashboard/admin/salons?status=pending&error=reason");

  const salon = await prisma.salon.findUnique({
    where: { id: parsed.data.salonId },
    select: { id: true, slug: true },
  });
  if (!salon) redirect("/dashboard/admin/salons?error=not-found");

  await prisma.salon.update({
    where: { id: salon.id },
    data: { verified: false, moderationReason: parsed.data.reason, reviewedAt: new Date() },
  });
  const owner = await prisma.salon.findUnique({ where: { id: salon.id }, select: { ownerId: true } });
  if (owner) {
    await prisma.notification.create({
      data: {
        userId: owner.ownerId,
        title: "Salon refusé",
        message: `Votre salon a été refusé. Motif : ${parsed.data.reason}`,
      },
    });
  }

  refreshSalonListings(salon.slug);
  redirect("/dashboard/admin/salons?status=pending&rejected=1");
}
