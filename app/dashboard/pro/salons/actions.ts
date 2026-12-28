"use server";

import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { BookingStatus, Prisma, Role } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getSession } from "@/app/lib/auth";
import { getFrenchCommuneCoordinates } from "@/lib/french-communes";
import { prisma } from "@/lib/prisma";

const salonSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().min(20).max(2000),
  address: z.string().trim().min(5).max(160),
  city: z.string().trim().min(2).max(100),
  postalCode: z.string().trim().regex(/^\d{5}$/),
  categoryId: z.string().trim().optional(),
});

const serviceSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().min(5).max(500),
  price: z.string().trim().regex(/^\d+(?:[,.]\d{1,2})?$/).transform((value) => Number(value.replace(",", "."))).pipe(z.number().finite().positive()),
  duration: z.string().trim().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(5).max(1440)).optional(),
  categoryId: z.string().trim().optional(),
});

const defaultBookingDurationSchema = z.string().trim().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(5).max(1440));
const timeRangeSchema = z.object({
  startTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  endTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
});

const MIN_PHOTOS = 5;
const MAX_PHOTOS = 10;
const MAX_PHOTO_SIZE = 3 * 1024 * 1024;
const uploadDirectory = join(process.cwd(), "public", "uploads", "salons");
const photoUrlPrefix = "/uploads/salons/";

class SalonHasBookingsError extends Error {}
class ServiceHasBookingsError extends Error {}
class BookingLifecycleError extends Error {}

function getImageExtension(file: File, bytes: Buffer) {
  if (
    file.type === "image/jpeg" &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) return "jpg";

  if (
    file.type === "image/png" &&
    bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) return "png";

  if (
    file.type === "image/webp" &&
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP"
  ) return "webp";

  return null;
}

export async function createSalon(formData: FormData) {
  const user = await getSession();
  if (!user) redirect("/login");
  if (user.role !== Role.PROFESSIONAL) {
    redirect(user.role === Role.ADMIN ? "/dashboard/admin" : "/dashboard/client");
  }

  if (!formData.get("city") || !formData.get("postalCode")) {
    redirect("/dashboard/pro/salons/new?error=commune");
  }

  const result = salonSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description"),
    address: formData.get("address"),
    city: formData.get("city"),
    postalCode: formData.get("postalCode"),
    categoryId: formData.get("categoryId") || undefined,
  });

  if (!result.success) redirect("/dashboard/pro/salons/new?error=invalid");

  const commune = await getFrenchCommuneCoordinates(result.data.city, result.data.postalCode);
  if (commune.status === "unavailable") redirect("/dashboard/pro/salons/new?error=commune-unavailable");
  if (commune.status === "not-found") redirect("/dashboard/pro/salons/new?error=commune");

  const photoValues = formData.getAll("photos");
  if (photoValues.some((value) => typeof value === "string" && value !== "")) {
    redirect("/dashboard/pro/salons/new?error=photos-count");
  }
  const photos = photoValues.filter((value): value is File => value instanceof File && value.size > 0);
  if (photos.length < MIN_PHOTOS || photos.length > MAX_PHOTOS) {
    redirect("/dashboard/pro/salons/new?error=photos-count");
  }
  if (photos.some((photo) => photo.size > MAX_PHOTO_SIZE)) {
    redirect("/dashboard/pro/salons/new?error=photos-size");
  }

  const preparedPhotos = [];
  for (const photo of photos) {
    const bytes = Buffer.from(await photo.arrayBuffer());
    const extension = getImageExtension(photo, bytes);
    if (!extension) redirect("/dashboard/pro/salons/new?error=photos-type");
    const filename = `${randomUUID()}.${extension}`;
    preparedPhotos.push({
      bytes,
      filePath: join(uploadDirectory, filename),
      url: `/uploads/salons/${filename}`,
    });
  }

  const { categoryId, ...salonData } = result.data;
  if (categoryId) {
    const category = await prisma.category.findUnique({ where: { id: categoryId }, select: { id: true } });
    if (!category) redirect("/dashboard/pro/salons/new?error=category");
  }

  const baseSlug = salonData.name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "salon";
  const slug = `${baseSlug}-${randomUUID().slice(0, 8)}`;

  await mkdir(uploadDirectory, { recursive: true });
  const savedFiles: string[] = [];
  try {
    for (const photo of preparedPhotos) {
      await writeFile(photo.filePath, photo.bytes, { flag: "wx" });
      savedFiles.push(photo.filePath);
    }

    await prisma.salon.create({
      data: {
        ...salonData,
        slug,
        latitude: commune.latitude,
        longitude: commune.longitude,
        coverUrl: preparedPhotos[0].url,
        ownerId: user.id,
        photos: {
          create: preparedPhotos.map(({ url }, position) => ({ url, position })),
        },
        ...(categoryId ? { categories: { create: { category: { connect: { id: categoryId } } } } } : {}),
      },
    });
  } catch (error) {
    const cleanupResults = await Promise.allSettled(savedFiles.map((filePath) => unlink(filePath)));
    const cleanupErrors = cleanupResults
      .filter((result): result is PromiseRejectedResult => result.status === "rejected")
      .map((result) => result.reason);
    if (cleanupErrors.length > 0) {
      throw new AggregateError([error, ...cleanupErrors], "Salon creation failed and uploaded files could not all be removed");
    }
    throw error;
  }

  revalidatePath("/dashboard/pro");
  revalidatePath("/discover");
  revalidatePath("/salons/[slug]", "page");
  redirect(`/dashboard/pro/salons/${slug}/services?setup=1`);
}

export async function createService(salonSlug: string, formData: FormData) {
  const user = await getSession();
  if (!user) redirect("/login");
  if (user.role !== Role.PROFESSIONAL) {
    redirect(user.role === Role.ADMIN ? "/dashboard/admin" : "/dashboard/client");
  }

  const salon = await prisma.salon.findFirst({
    where: { slug: salonSlug, ownerId: user.id },
    select: { id: true },
  });
  if (!salon) redirect("/dashboard/pro");

  const result = serviceSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description"),
    price: formData.get("price"),
    duration: formData.get("duration") || undefined,
    categoryId: formData.get("categoryId") || undefined,
  });
  if (!result.success) redirect(`/dashboard/pro/salons/${salonSlug}/services?error=service-invalid`);

  const { categoryId, ...serviceData } = result.data;
  if (categoryId) {
    const category = await prisma.category.findUnique({ where: { id: categoryId }, select: { id: true } });
    if (!category) redirect(`/dashboard/pro/salons/${salonSlug}/services?error=service-category`);
  }

  await prisma.service.create({
    data: {
      ...serviceData,
      salonId: salon.id,
      categoryId: categoryId ?? null,
    },
  });

  revalidatePath("/dashboard/pro");
  revalidatePath(`/dashboard/pro/salons/${salonSlug}/services`);
  revalidatePath(`/salons/${salonSlug}`);
  redirect(`/dashboard/pro/salons/${salonSlug}/services?added=1`);
}

export async function saveWeeklyAvailability(salonSlug: string, formData: FormData) {
  const user = await getSession();
  if (!user) redirect("/login");
  if (user.role !== Role.PROFESSIONAL) {
    redirect(user.role === Role.ADMIN ? "/dashboard/admin" : "/dashboard/client");
  }

  const salon = await prisma.salon.findFirst({
    where: { slug: salonSlug, ownerId: user.id },
    select: { id: true },
  });
  if (!salon) redirect("/dashboard/pro");

  const durationResult = defaultBookingDurationSchema.safeParse(formData.get("defaultBookingDuration"));
  if (!durationResult.success) redirect(`/dashboard/pro/salons/${salonSlug}/availability?error=duration`);

  const periods: Array<{ dayOfWeek: number; startTime: string; endTime: string }> = [];
  for (let dayOfWeek = 1; dayOfWeek <= 7; dayOfWeek += 1) {
    const dayPeriods: Array<{ startTime: string; endTime: string }> = [];
    for (let periodIndex = 0; periodIndex < 2; periodIndex += 1) {
      const startTime = String(formData.get(`day-${dayOfWeek}-start-${periodIndex}`) ?? "").trim();
      const endTime = String(formData.get(`day-${dayOfWeek}-end-${periodIndex}`) ?? "").trim();
      if (!startTime && !endTime) continue;

      const result = timeRangeSchema.safeParse({ startTime, endTime });
      if (!result.success || result.data.startTime >= result.data.endTime) {
        redirect(`/dashboard/pro/salons/${salonSlug}/availability?error=hours`);
      }
      dayPeriods.push(result.data);
    }

    dayPeriods.sort((left, right) => left.startTime.localeCompare(right.startTime));
    for (let index = 1; index < dayPeriods.length; index += 1) {
      if (dayPeriods[index].startTime < dayPeriods[index - 1].endTime) {
        redirect(`/dashboard/pro/salons/${salonSlug}/availability?error=overlap`);
      }
    }
    periods.push(...dayPeriods.map((period) => ({ dayOfWeek, ...period })));
  }

  await prisma.$transaction(async (transaction) => {
    await transaction.weeklyAvailability.deleteMany({ where: { salonId: salon.id } });
    if (periods.length > 0) {
      await transaction.weeklyAvailability.createMany({ data: periods.map((period) => ({ ...period, salonId: salon.id })) });
    }
    await transaction.salon.update({
      where: { id: salon.id },
      data: { defaultBookingDuration: durationResult.data },
    });
  });

  revalidatePath(`/dashboard/pro/salons/${salonSlug}/availability`);
  revalidatePath(`/salons/${salonSlug}`);
  redirect(`/dashboard/pro/salons/${salonSlug}/availability?saved=1`);
}

export async function updateSalon(salonSlug: string, formData: FormData) {
  const user = await getSession();
  if (!user) redirect("/login");
  if (user.role !== Role.PROFESSIONAL) {
    redirect(user.role === Role.ADMIN ? "/dashboard/admin" : "/dashboard/client");
  }

  const salon = await prisma.salon.findFirst({
    where: { slug: salonSlug, ownerId: user.id },
    include: { photos: { orderBy: { position: "asc" } } },
  });
  if (!salon) redirect("/dashboard/pro");

  const result = salonSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description"),
    address: formData.get("address"),
    city: formData.get("city"),
    postalCode: formData.get("postalCode"),
    categoryId: formData.get("categoryId") || undefined,
  });
  if (!result.success) redirect(`/dashboard/pro/salons/${salonSlug}/edit?error=invalid`);

  const commune = await getFrenchCommuneCoordinates(result.data.city, result.data.postalCode);
  if (commune.status === "unavailable") redirect(`/dashboard/pro/salons/${salonSlug}/edit?error=commune-unavailable`);
  if (commune.status === "not-found") redirect(`/dashboard/pro/salons/${salonSlug}/edit?error=commune`);

  const photoValues = formData.getAll("photos");
  if (photoValues.some((value) => typeof value === "string" && value !== "")) {
    redirect(`/dashboard/pro/salons/${salonSlug}/edit?error=photos-count`);
  }
  const photos = photoValues.filter((value): value is File => value instanceof File && value.size > 0);
  if (photos.length > 0 && (photos.length < MIN_PHOTOS || photos.length > MAX_PHOTOS)) {
    redirect(`/dashboard/pro/salons/${salonSlug}/edit?error=photos-count`);
  }
  if (photos.some((photo) => photo.size > MAX_PHOTO_SIZE)) {
    redirect(`/dashboard/pro/salons/${salonSlug}/edit?error=photos-size`);
  }

  const preparedPhotos: Array<{ bytes: Buffer; filePath: string; url: string }> = [];
  for (const photo of photos) {
    const bytes = Buffer.from(await photo.arrayBuffer());
    const extension = getImageExtension(photo, bytes);
    if (!extension) redirect(`/dashboard/pro/salons/${salonSlug}/edit?error=photos-type`);
    const filename = `${randomUUID()}.${extension}`;
    preparedPhotos.push({
      bytes,
      filePath: join(uploadDirectory, filename),
      url: `${photoUrlPrefix}${filename}`,
    });
  }

  const { categoryId, ...salonData } = result.data;
  if (categoryId) {
    const category = await prisma.category.findUnique({ where: { id: categoryId }, select: { id: true } });
    if (!category) redirect(`/dashboard/pro/salons/${salonSlug}/edit?error=category`);
  }

  const savedFiles: string[] = [];
  try {
    for (const photo of preparedPhotos) {
      await mkdir(uploadDirectory, { recursive: true });
      await writeFile(photo.filePath, photo.bytes, { flag: "wx" });
      savedFiles.push(photo.filePath);
    }

    await prisma.$transaction(async (transaction) => {
      await transaction.salon.update({
        where: { id: salon.id },
        data: {
          ...salonData,
          latitude: commune.latitude,
          longitude: commune.longitude,
          verified: false,
          moderationReason: null,
          reviewedAt: null,
          ...(preparedPhotos.length > 0 ? { coverUrl: preparedPhotos[0].url } : {}),
        },
      });
      await transaction.salonCategory.deleteMany({ where: { salonId: salon.id } });
      if (categoryId) {
        await transaction.salonCategory.create({
          data: { salonId: salon.id, categoryId },
        });
      }
      if (preparedPhotos.length > 0) {
        await transaction.salonPhoto.deleteMany({ where: { salonId: salon.id } });
        await transaction.salonPhoto.createMany({
          data: preparedPhotos.map(({ url }, position) => ({ salonId: salon.id, url, position })),
        });
      }
    });
  } catch (error) {
    const cleanupResults = await Promise.allSettled(savedFiles.map((filePath) => unlink(filePath)));
    const cleanupErrors = cleanupResults
      .filter((result): result is PromiseRejectedResult => result.status === "rejected")
      .map((result) => result.reason);
    if (cleanupErrors.length > 0) {
      throw new AggregateError([error, ...cleanupErrors], "Salon update failed and uploaded files could not all be removed");
    }
    throw error;
  }

  if (preparedPhotos.length > 0) {
    await removeSalonPhotoFiles(salon.photos.map(({ url }) => url));
  }
  revalidateSalonManagement(salonSlug);
  redirect(`/dashboard/pro/salons/${salonSlug}/edit?saved=1`);
}

export async function updateService(salonSlug: string, formData: FormData) {
  const user = await getSession();
  if (!user) redirect("/login");
  if (user.role !== Role.PROFESSIONAL) {
    redirect(user.role === Role.ADMIN ? "/dashboard/admin" : "/dashboard/client");
  }

  const salon = await prisma.salon.findFirst({
    where: { slug: salonSlug, ownerId: user.id },
    select: { id: true },
  });
  if (!salon) redirect("/dashboard/pro");

  const serviceId = String(formData.get("serviceId") ?? "");
  const result = serviceSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description"),
    price: formData.get("price"),
    duration: formData.get("duration") || undefined,
    categoryId: formData.get("categoryId") || undefined,
  });
  if (!serviceId || !result.success) {
    redirect(`/dashboard/pro/salons/${salonSlug}/services?error=service-invalid`);
  }

  const service = await prisma.service.findFirst({
    where: { id: serviceId, salonId: salon.id },
    select: { id: true },
  });
  if (!service) redirect(`/dashboard/pro/salons/${salonSlug}/services?error=service-not-found`);

  const { categoryId, ...serviceData } = result.data;
  if (categoryId) {
    const category = await prisma.category.findUnique({ where: { id: categoryId }, select: { id: true } });
    if (!category) redirect(`/dashboard/pro/salons/${salonSlug}/services?error=service-category`);
  }

  await prisma.service.update({
    where: { id: service.id },
    data: { ...serviceData, categoryId: categoryId ?? null },
  });
  revalidatePath("/dashboard/pro");
  revalidatePath(`/dashboard/pro/salons/${salonSlug}/services`);
  revalidatePath(`/salons/${salonSlug}`);
  redirect(`/dashboard/pro/salons/${salonSlug}/services?updated=1`);
}

export async function deleteService(salonSlug: string, formData: FormData) {
  const user = await getSession();
  if (!user) redirect("/login");
  if (user.role !== Role.PROFESSIONAL) {
    redirect(user.role === Role.ADMIN ? "/dashboard/admin" : "/dashboard/client");
  }

  const salon = await prisma.salon.findFirst({
    where: { slug: salonSlug, ownerId: user.id },
    select: { id: true },
  });
  if (!salon) redirect("/dashboard/pro");

  const serviceId = String(formData.get("serviceId") ?? "");
  const service = await prisma.service.findFirst({
    where: { id: serviceId, salonId: salon.id },
    select: { id: true },
  });
  if (!service) redirect(`/dashboard/pro/salons/${salonSlug}/services?error=service-not-found`);

  try {
    await prisma.$transaction(async (transaction) => {
      const bookingCount = await transaction.booking.count({ where: { serviceId: service.id } });
      if (bookingCount > 0) throw new ServiceHasBookingsError();
      await transaction.service.delete({ where: { id: service.id } });
    });
  } catch (error) {
    if (error instanceof ServiceHasBookingsError) {
      redirect(`/dashboard/pro/salons/${salonSlug}/services?error=service-in-use`);
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      redirect(`/dashboard/pro/salons/${salonSlug}/services?error=service-in-use`);
    }
    throw error;
  }

  revalidatePath("/dashboard/pro");
  revalidatePath(`/dashboard/pro/salons/${salonSlug}/services`);
  revalidatePath(`/salons/${salonSlug}`);
  redirect(`/dashboard/pro/salons/${salonSlug}/services?deleted=1`);
}

export async function setServiceActive(salonSlug: string, formData: FormData) {
  const user = await getSession();
  if (!user) redirect("/login");
  if (user.role !== Role.PROFESSIONAL) {
    redirect(user.role === Role.ADMIN ? "/dashboard/admin" : "/dashboard/client");
  }

  const salon = await prisma.salon.findFirst({
    where: { slug: salonSlug, ownerId: user.id },
    select: { id: true },
  });
  if (!salon) redirect("/dashboard/pro");

  const serviceId = String(formData.get("serviceId") ?? "");
  const activeValue = String(formData.get("active") ?? "");
  if (activeValue !== "true" && activeValue !== "false") {
    redirect(`/dashboard/pro/salons/${salonSlug}/services?error=service-invalid`);
  }
  const service = await prisma.service.findFirst({
    where: { id: serviceId, salonId: salon.id },
    select: { id: true },
  });
  if (!service) redirect(`/dashboard/pro/salons/${salonSlug}/services?error=service-not-found`);

  await prisma.service.update({ where: { id: service.id }, data: { active: activeValue === "true" } });
  revalidatePath("/dashboard/pro");
  revalidatePath(`/dashboard/pro/salons/${salonSlug}/services`);
  revalidatePath(`/salons/${salonSlug}`);
  redirect(`/dashboard/pro/salons/${salonSlug}/services?visibility=${activeValue}`);
}

export async function setSalonActive(salonSlug: string, formData: FormData) {
  const user = await getSession();
  if (!user) redirect("/login");
  if (user.role !== Role.PROFESSIONAL) {
    redirect(user.role === Role.ADMIN ? "/dashboard/admin" : "/dashboard/client");
  }

  const activeValue = String(formData.get("active") ?? "");
  if (activeValue !== "true" && activeValue !== "false") redirect("/dashboard/pro");
  const salon = await prisma.salon.findFirst({
    where: { slug: salonSlug, ownerId: user.id },
    select: { id: true },
  });
  if (!salon) redirect("/dashboard/pro");

  await prisma.salon.update({ where: { id: salon.id }, data: { active: activeValue === "true" } });
  revalidateSalonManagement(salonSlug);
  redirect(`/dashboard/pro?salon=${activeValue === "true" ? "activated" : "paused"}`);
}

export async function deleteSalon(salonSlug: string) {
  const user = await getSession();
  if (!user) redirect("/login");
  if (user.role !== Role.PROFESSIONAL) {
    redirect(user.role === Role.ADMIN ? "/dashboard/admin" : "/dashboard/client");
  }

  const salon = await prisma.salon.findFirst({
    where: { slug: salonSlug, ownerId: user.id },
    include: { photos: { select: { url: true } } },
  });
  if (!salon) redirect("/dashboard/pro");

  try {
    await prisma.$transaction(async (transaction) => {
      const bookingCount = await transaction.booking.count({ where: { salonId: salon.id } });
      if (bookingCount > 0) throw new SalonHasBookingsError();

      await transaction.favorite.deleteMany({ where: { salonId: salon.id } });
      await transaction.review.deleteMany({ where: { salonId: salon.id } });
      await transaction.salonCategory.deleteMany({ where: { salonId: salon.id } });
      await transaction.weeklyAvailability.deleteMany({ where: { salonId: salon.id } });
      await transaction.bookingTimeBlock.deleteMany({ where: { salonId: salon.id } });
      await transaction.availabilitySlot.deleteMany({ where: { salonId: salon.id } });
      await transaction.service.deleteMany({ where: { salonId: salon.id } });
      await transaction.salonPhoto.deleteMany({ where: { salonId: salon.id } });
      await transaction.salon.delete({ where: { id: salon.id } });
    });
  } catch (error) {
    if (error instanceof SalonHasBookingsError) {
      redirect(`/dashboard/pro/salons/${salonSlug}/edit?error=salon-in-use`);
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      redirect(`/dashboard/pro/salons/${salonSlug}/edit?error=salon-in-use`);
    }
    throw error;
  }

  await removeSalonPhotoFiles(salon.photos.map(({ url }) => url));
  revalidateSalonManagement(salonSlug);
  redirect("/dashboard/pro?deleted=1");
}

export async function completeBooking(bookingId: string) {
  await updateBookingLifecycle(bookingId, BookingStatus.COMPLETED);
}

export async function markBookingNoShow(bookingId: string) {
  await updateBookingLifecycle(bookingId, BookingStatus.NO_SHOW);
}

async function updateBookingLifecycle(bookingId: string, status: "COMPLETED" | "NO_SHOW") {
  const user = await getSession();
  if (!user) redirect("/login");
  if (user.role !== Role.PROFESSIONAL) {
    redirect(user.role === Role.ADMIN ? "/dashboard/admin" : "/dashboard/client");
  }

  try {
    await prisma.$transaction(async (transaction) => {
      const booking = await transaction.booking.findFirst({
        where: { id: bookingId, salon: { ownerId: user.id } },
        include: { salon: { select: { name: true } } },
      });
      if (!booking || booking.status !== BookingStatus.CONFIRMED) throw new BookingLifecycleError();
      if ((booking.endsAt ?? booking.date) > new Date()) throw new BookingLifecycleError();

      const update = await transaction.booking.updateMany({
        where: { id: booking.id, status: BookingStatus.CONFIRMED },
        data: { status },
      });
      if (update.count !== 1) throw new BookingLifecycleError();

      await transaction.notification.create({
        data: {
          userId: booking.clientId,
          title: status === "COMPLETED" ? "Rendez-vous terminé" : "Rendez-vous manqué",
          message: status === "COMPLETED"
            ? `Votre rendez-vous chez ${booking.salon.name} a été marqué comme terminé.`
            : `Votre rendez-vous chez ${booking.salon.name} a été marqué comme non honoré.`,
        },
      });
    });
  } catch (error) {
    if (error instanceof BookingLifecycleError) redirect("/dashboard/pro?booking=not-completable");
    throw error;
  }

  revalidatePath("/dashboard/pro");
  revalidatePath("/dashboard/client");
  redirect("/dashboard/pro?booking=updated");
}

function revalidateSalonManagement(salonSlug: string) {
  revalidatePath("/dashboard/pro");
  revalidatePath("/dashboard/client");
  revalidatePath("/dashboard/admin");
  revalidatePath("/dashboard/admin/salons");
  revalidatePath("/");
  revalidatePath("/discover");
  revalidatePath(`/salons/${salonSlug}`);
}

async function removeSalonPhotoFiles(urls: string[]) {
  const paths = urls.flatMap((url) => {
    if (!url.startsWith(photoUrlPrefix)) return [];
    const filename = url.slice(photoUrlPrefix.length);
    if (!filename || basename(filename) !== filename) return [];
    return [join(uploadDirectory, filename)];
  });
  const results = await Promise.allSettled(paths.map((path) => unlink(path)));
  const errors = results
    .filter((result): result is PromiseRejectedResult => result.status === "rejected")
    .map((result) => result.reason);
  if (errors.length > 0) {
    console.error("Could not remove all managed salon photos", errors);
  }
}
