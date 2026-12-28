import { redirect } from "next/navigation";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { BookingStatus } from "@prisma/client";
import { getSession } from "@/app/lib/auth";
import { prisma } from "@/lib/prisma";
import { CalendarDays, Euro, Plus, Scissors, Users } from "lucide-react";
import { cancelBooking } from "@/app/salons/[slug]/actions";
import { completeBooking, markBookingNoShow, setSalonActive } from "./salons/actions";

export const dynamic = "force-dynamic";

async function markNotificationRead(formData: FormData) {
  "use server";
  const notificationId = String(formData.get("notificationId") ?? "");
  const user = await getSession();
  if (!user) redirect("/login");
  await prisma.notification.updateMany({
    where: { id: notificationId, userId: user.id },
    data: { read: true },
  });
  revalidatePath("/dashboard/pro");
}

export default async function ProDashboard({ searchParams }: { searchParams: Promise<{ created?: string; deleted?: string; booking?: string; salon?: string }> }) {
  const user = await getSession();
  if (!user) redirect("/login");
  if (user.role !== "PROFESSIONAL") redirect(`/dashboard/${user.role === "ADMIN" ? "admin" : "client"}`);
  const now = new Date();
  const activeBookingStatuses = [BookingStatus.CONFIRMED, BookingStatus.COMPLETED, BookingStatus.NO_SHOW];
  const [{ created, deleted, booking: bookingMessage, salon: salonMessage }, salons, upcomingBookings, bookingsToClose, recentBookings, completedRevenue, bookingCount, clientIds, notifications] = await Promise.all([
    searchParams,
    prisma.salon.findMany({ where: { ownerId: user.id }, include: { services: true } }),
    prisma.booking.findMany({
      where: { salon: { ownerId: user.id }, status: "CONFIRMED", date: { gte: now } },
      include: { salon: { select: { name: true } }, client: { select: { name: true } }, service: true },
      orderBy: { date: "asc" },
      take: 20,
    }),
    prisma.booking.findMany({
      where: {
        salon: { ownerId: user.id },
        status: "CONFIRMED",
        OR: [{ endsAt: { lte: now } }, { endsAt: null, date: { lte: now } }],
      },
      include: { salon: { select: { name: true } }, client: { select: { name: true } }, service: true },
      orderBy: { date: "desc" },
      take: 20,
    }),
    prisma.booking.findMany({
      where: { salon: { ownerId: user.id }, status: { in: ["COMPLETED", "NO_SHOW", "CANCELLED"] } },
      include: { salon: { select: { name: true } }, client: { select: { name: true } }, service: true },
      orderBy: { date: "desc" },
      take: 20,
    }),
    prisma.booking.aggregate({
      where: { salon: { ownerId: user.id }, status: "COMPLETED" },
      _sum: { price: true },
    }),
    prisma.booking.count({
      where: { salon: { ownerId: user.id }, status: { in: activeBookingStatuses } },
    }),
    prisma.booking.findMany({
      where: { salon: { ownerId: user.id }, status: { in: activeBookingStatuses } },
      select: { clientId: true },
      distinct: ["clientId"],
    }),
    prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);
  const currency = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
  const stats = [
    { label: "CA estimé (terminés)", value: currency.format(completedRevenue._sum.price ?? 0), icon: Euro },
    { label: "Rendez-vous", value: bookingCount.toString(), icon: CalendarDays },
    { label: "Prestations", value: salons.reduce((sum, salon) => sum + salon.services.filter((service) => service.active).length, 0).toString(), icon: Scissors },
    { label: "Clients", value: clientIds.length.toString(), icon: Users },
  ];
  const bookingStatuses: Record<string, string> = {
    COMPLETED: "Terminé",
    NO_SHOW: "Absent",
    CANCELLED: "Annulé",
  };
  return (
    <main className="min-h-screen bg-[#171717] text-white">
      <header className="border-b border-white/10">
        <div className="mx-auto flex h-20 max-w-[1380px] items-center justify-between px-5 lg:px-10">
          <Link href="/" className="font-display text-3xl font-bold">Beauty<span className="text-[#d9a6a0]">Book</span></Link>
          <p className="text-sm font-bold">{user.name}</p>
        </div>
      </header>
      <div className="mx-auto max-w-[1380px] px-5 py-10 lg:px-10">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#d9a6a0]">Espace professionnel</p>
        <h1 className="mt-2 font-display text-5xl font-semibold">Tableau de bord</h1>
        {created === "1" && <p role="status" className="mt-5 rounded-xl bg-green-50 px-4 py-3 text-sm font-semibold text-green-800">La fiche de votre salon a bien été créée.</p>}
        {deleted === "1" && <p role="status" className="mt-5 rounded-xl bg-green-50 px-4 py-3 text-sm font-semibold text-green-800">Le salon a été supprimé.</p>}
        {salonMessage === "paused" && <p role="status" className="mt-5 rounded-xl bg-green-50 px-4 py-3 text-sm font-semibold text-green-800">La fiche du salon est masquée aux clients. Les réservations existantes restent accessibles.</p>}
        {salonMessage === "activated" && <p role="status" className="mt-5 rounded-xl bg-green-50 px-4 py-3 text-sm font-semibold text-green-800">La fiche du salon est de nouveau visible.</p>}
        {bookingMessage === "updated" && <p role="status" className="mt-5 rounded-xl bg-green-50 px-4 py-3 text-sm font-semibold text-green-800">Le statut du rendez-vous a été mis à jour.</p>}
        {bookingMessage === "not-completable" && <p role="alert" className="mt-5 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">Ce rendez-vous ne peut pas être clôturé : vérifiez son statut et son horaire.</p>}
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
              <stat.icon size={20} className="text-[#d9a6a0]" />
              <p className="mt-8 font-display text-4xl font-bold">{stat.value}</p>
              <p className="mt-1 text-sm text-white/55">{stat.label}</p>
            </div>
          ))}
        </div>
        <section className="mt-8 rounded-2xl bg-[#faf9f6] p-6 text-[#171717]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-display text-3xl font-semibold">Vos établissements</h2>
            <Link href="/dashboard/pro/salons/new" className="inline-flex items-center gap-2 rounded-full bg-[#171717] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#b66f67]">
              <Plus size={16} /> Ajouter un salon
            </Link>
          </div>
          {salons.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-black/15 py-12 text-center">
              <p className="font-semibold">Créez le profil de votre salon</p>
              <p className="mt-1 text-sm text-black/50">Présentez votre établissement aux clients BeautyBook.</p>
              <Link href="/dashboard/pro/salons/new" className="mt-5 inline-flex rounded-full bg-[#171717] px-5 py-3 text-sm font-bold text-white">Créer la fiche du salon</Link>
            </div>
          ) : (
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {salons.map((salon) => (
                <article key={salon.id} className="rounded-xl border border-black/8 p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="font-display text-2xl font-bold">{salon.name}</h3>
                      <p className="mt-1 text-sm text-black/50">{salon.address}, {salon.postalCode} {salon.city}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${salon.verified && salon.active ? "bg-green-50 text-green-700" : salon.moderationReason ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"}`}>
                      {salon.verified ? salon.active ? "Approuvé et visible" : "Masqué aux clients" : salon.moderationReason ? "Refusé" : "En attente de vérification"}
                    </span>
                  </div>
                  {!salon.verified && salon.moderationReason && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">Motif du refus : {salon.moderationReason}</p>}
                  <p className="mt-4 text-sm text-black/55">{salon.services.length} prestation{salon.services.length > 1 ? "s" : ""}</p>
                  <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm font-bold text-[#9b554f]">
                    <Link href={`/dashboard/pro/salons/${salon.slug}/edit`} className="hover:underline">Modifier la fiche</Link>
                    <Link href={`/dashboard/pro/salons/${salon.slug}/services`} className="hover:underline">Gérer prestations et tarifs</Link>
                    <Link href={`/dashboard/pro/salons/${salon.slug}/availability`} className="hover:underline">Gérer les horaires</Link>
                    {salon.verified && (
                      <form action={setSalonActive.bind(null, salon.slug)}>
                        <input type="hidden" name="active" value={salon.active ? "false" : "true"} />
                        <button type="submit" className="font-bold hover:underline">{salon.active ? "Masquer le salon" : "Réactiver le salon"}</button>
                      </form>
                    )}
                    {salon.verified
                      ? salon.active ? <Link href={`/salons/${salon.slug}`} className="hover:underline">Voir la fiche publique</Link> : <span className="font-normal text-black/45">Fiche publique masquée</span>
                      : <span className="font-normal text-black/45">Fiche masquée jusqu’à validation</span>}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
        <section className="mt-8 rounded-2xl bg-[#faf9f6] p-6 text-[#171717]">
          <h2 className="font-display text-3xl font-semibold">Rendez-vous à clôturer</h2>
          <p className="mt-1 text-sm text-black/55">Après l’heure de fin, indiquez si le rendez-vous a eu lieu ou si le client ne s’est pas présenté.</p>
          {bookingsToClose.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-black/15 py-8 text-center text-sm text-black/50">Aucun rendez-vous en attente de clôture.</p>
          ) : (
            <div className="mt-5 space-y-3">
              {bookingsToClose.map((booking) => (
                <article key={booking.id} className="flex flex-col justify-between gap-4 rounded-xl border border-black/8 p-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="font-semibold">{booking.service.name} · {booking.salon.name}</p>
                    <p className="mt-1 text-sm text-black/55">{new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeStyle: "short", timeZone: "Europe/Paris" }).format(booking.date)} · {booking.client.name}</p>
                    <p className="mt-1 text-xs text-black/45">{currency.format(booking.price ?? booking.service.price)} · {booking.durationMinutes ?? booking.service.duration ?? 30} min</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <form action={completeBooking.bind(null, booking.id)}>
                      <button type="submit" className="rounded-full bg-[#171717] px-4 py-2 text-xs font-bold text-white hover:bg-green-700">Marquer terminé</button>
                    </form>
                    <form action={markBookingNoShow.bind(null, booking.id)}>
                      <button type="submit" className="rounded-full border border-amber-200 px-4 py-2 text-xs font-bold text-amber-800 hover:bg-amber-50">Client absent</button>
                    </form>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
        <section className="mt-8 rounded-2xl bg-[#faf9f6] p-6 text-[#171717]">
          <h2 className="font-display text-3xl font-semibold">Prochains rendez-vous</h2>
          {bookingMessage === "cancelled" && <p role="status" className="mt-4 rounded-xl bg-green-50 p-3 text-sm text-green-800">Le rendez-vous a été annulé.</p>}
          {bookingMessage === "not-cancellable" && <p role="alert" className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Ce rendez-vous ne peut plus être annulé depuis votre espace.</p>}
          {upcomingBookings.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-black/15 py-10 text-center text-sm text-black/50">Aucune réservation à venir.</p>
          ) : (
            <div className="mt-5 space-y-3">
              {upcomingBookings.map((booking) => (
                <article key={booking.id} className="flex flex-col justify-between gap-4 rounded-xl border border-black/8 p-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="font-semibold">{booking.service.name} · {booking.salon.name}</p>
                    <p className="mt-1 text-sm text-black/55">{new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeStyle: "short", timeZone: "Europe/Paris" }).format(booking.date)} · {booking.client.name}</p>
                    <p className="mt-1 text-xs text-black/45">{booking.price ?? booking.service.price} € · {booking.durationMinutes ?? booking.service.duration ?? 30} min</p>
                  </div>
                  <form action={cancelBooking.bind(null, booking.id)}>
                    <button type="submit" className="rounded-full border border-red-200 px-4 py-2 text-xs font-bold text-red-700 hover:bg-red-50">Annuler la réservation</button>
                  </form>
                </article>
              ))}
            </div>
          )}
        </section>
        <section className="mt-8 rounded-2xl bg-[#faf9f6] p-6 text-[#171717]">
          <h2 className="font-display text-3xl font-semibold">Historique récent</h2>
          {recentBookings.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-black/15 py-8 text-center text-sm text-black/50">Aucun rendez-vous terminé ou annulé.</p>
          ) : (
            <div className="mt-5 space-y-3">
              {recentBookings.map((booking) => (
                <article key={booking.id} className="flex flex-col justify-between gap-2 rounded-xl border border-black/8 p-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="font-semibold">{booking.service.name} · {booking.salon.name}</p>
                    <p className="mt-1 text-sm text-black/55">{new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeStyle: "short", timeZone: "Europe/Paris" }).format(booking.date)} · {booking.client.name}</p>
                  </div>
                  <span className="rounded-full bg-black/5 px-3 py-1 text-xs font-bold">{bookingStatuses[booking.status] ?? booking.status}</span>
                </article>
              ))}
            </div>
          )}
        </section>
        <section className="mt-8 rounded-2xl bg-[#faf9f6] p-6 text-[#171717]">
          <h2 className="font-display text-3xl font-semibold">Notifications</h2>
          {notifications.length === 0 ? (
            <p className="mt-5 rounded-xl border border-dashed border-black/15 py-10 text-center text-sm text-black/50">Aucune notification pour le moment.</p>
          ) : (
            <div className="mt-5 space-y-3">
              {notifications.map((notification) => (
                <article key={notification.id} className={`rounded-xl border p-4 ${notification.read ? "border-black/8" : "border-[#d9a6a0] bg-white"}`}>
                  <p className="font-semibold">{notification.title}</p>
                  <p className="mt-1 text-sm leading-5 text-black/60">{notification.message}</p>
                  {!notification.read && (
                    <form action={markNotificationRead} className="mt-3">
                      <input type="hidden" name="notificationId" value={notification.id} />
                      <button type="submit" className="text-xs font-bold text-[#9b554f]">Marquer comme lue</button>
                    </form>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
