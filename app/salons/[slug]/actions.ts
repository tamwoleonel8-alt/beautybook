"use server";

import { BookingStatus, Prisma, Role } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession } from "@/app/lib/auth";
import {
  BOOKING_HORIZON_DAYS,
  BOOKING_INCREMENT_MINUTES,
  getBookingTimeBlocks,
  getParisDateString,
  getParisMinutesOfDay,
  getParisWeekday,
  isValidDateString,
} from "@/lib/booking-time";
import { prisma } from "@/lib/prisma";

class SlotAlreadyTakenError extends Error {}

export async function createBooking(salonSlug: string, formData: FormData) {
  const user = await getSession();
  if (!user) redirect("/login");
  if (user.role !== Role.CLIENT) {
    redirect(user.role === Role.PROFESSIONAL ? "/dashboard/pro" : "/dashboard/admin");
  }

  const serviceId = String(formData.get("serviceId") ?? "");
  const date = String(formData.get("date") ?? "");
  const startsAtValue = String(formData.get("startsAt") ?? "");
  const startsAt = new Date(startsAtValue);
  if (!isValidDateString(date) || Number.isNaN(startsAt.getTime())) {
    redirect(`/salons/${salonSlug}?booking=invalid`);
  }

  const now = new Date();
  const today = getParisDateString(now);
  const lastBookableDay = new Date(`${today}T12:00:00.000Z`);
  lastBookableDay.setUTCDate(lastBookableDay.getUTCDate() + BOOKING_HORIZON_DAYS);
  const maxDate = lastBookableDay.toISOString().slice(0, 10);
  const startIsoDate = getParisDateString(startsAt);
  if (date !== startIsoDate || date < today || date > maxDate) {
    redirect(`/salons/${salonSlug}?booking=invalid`);
  }

  const salon = await prisma.salon.findFirst({
    where: { slug: salonSlug, verified: true },
    include: { weeklyAvailability: { where: { dayOfWeek: getParisWeekday(date) } } },
  });
  if (!salon) redirect("/discover");
  const service = await prisma.service.findFirst({ where: { id: serviceId, salonId: salon.id } });
  if (!service) redirect(`/salons/${salonSlug}?booking=invalid`);

  const durationMinutes = service.duration ?? salon.defaultBookingDuration;
  const startMinutes = getParisMinutesOfDay(startsAt);
  const reservedMinutes = Math.ceil(durationMinutes / BOOKING_INCREMENT_MINUTES) * BOOKING_INCREMENT_MINUTES;
  const validPeriod = salon.weeklyAvailability.some((period) => {
    const [startHour, startMinute] = period.startTime.split(":").map(Number);
    const [endHour, endMinute] = period.endTime.split(":").map(Number);
    const periodStart = startHour * 60 + startMinute;
    const periodEnd = endHour * 60 + endMinute;
    return startMinutes >= periodStart && startMinutes + reservedMinutes <= periodEnd;
  });
  if (
    startsAt <= now ||
    startMinutes % BOOKING_INCREMENT_MINUTES !== 0 ||
    !validPeriod
  ) redirect(`/salons/${salonSlug}?booking=invalid`);

  const timeBlocks = getBookingTimeBlocks(startsAt, durationMinutes);
  try {
    await prisma.$transaction(async (transaction) => {
      const existingBlock = await transaction.bookingTimeBlock.findFirst({
        where: {
          salonId: salon.id,
          startsAt: { in: timeBlocks },
        },
        select: { salonId: true },
      });
      if (existingBlock) throw new SlotAlreadyTakenError();

      const booking = await transaction.booking.create({
        data: {
          status: BookingStatus.CONFIRMED,
          date: startsAt,
          endsAt: new Date(startsAt.getTime() + durationMinutes * 60_000),
          durationMinutes,
          price: service.price,
          clientId: user.id,
          salonId: salon.id,
          serviceId: service.id,
        },
      });
      await transaction.bookingTimeBlock.createMany({
        data: timeBlocks.map((block) => ({ salonId: salon.id, startsAt: block, bookingId: booking.id })),
      });
    });
  } catch (error) {
    if (error instanceof SlotAlreadyTakenError) {
      redirect(`/salons/${salonSlug}?booking=taken&service=${service.id}&date=${date}`);
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      redirect(`/salons/${salonSlug}?booking=taken&service=${service.id}&date=${date}`);
    }
    throw error;
  }

  revalidatePath("/dashboard/client");
  revalidatePath("/dashboard/pro");
  revalidatePath(`/salons/${salonSlug}`);
  redirect(`/salons/${salonSlug}?booking=success`);
}

export async function cancelBooking(bookingId: string) {
  const user = await getSession();
  if (!user) redirect("/login");

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { salon: { select: { slug: true, ownerId: true } } },
  });
  if (!booking || booking.status !== BookingStatus.CONFIRMED) redirect("/dashboard/client?booking=not-cancellable");
  if (booking.clientId !== user.id && booking.salon.ownerId !== user.id) {
    redirect(user.role === Role.PROFESSIONAL ? "/dashboard/pro" : "/dashboard/client");
  }
  if (booking.date <= new Date()) {
    redirect(booking.clientId === user.id ? "/dashboard/client?booking=not-cancellable" : "/dashboard/pro?booking=not-cancellable");
  }

  await prisma.$transaction([
    prisma.bookingTimeBlock.deleteMany({ where: { bookingId: booking.id } }),
    prisma.booking.update({ where: { id: booking.id }, data: { status: BookingStatus.CANCELLED } }),
  ]);
  revalidatePath("/dashboard/client");
  revalidatePath("/dashboard/pro");
  revalidatePath(`/salons/${booking.salon.slug}`);
  redirect(booking.clientId === user.id ? "/dashboard/client?booking=cancelled" : "/dashboard/pro?booking=cancelled");
}
