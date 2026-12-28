import { redirect } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { getSession } from "@/app/lib/auth";
import { CalendarDays, Heart, ReceiptText, UserRound } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { cancelBooking } from "@/app/salons/[slug]/actions";
import NotificationsBell from "./NotificationsBell";

export const dynamic = "force-dynamic";

export default async function ClientDashboard({ searchParams }: { searchParams: Promise<{ booking?: string }> }) {
  const user = await getSession();
  if (!user) redirect("/login");
  if (user.role !== "CLIENT") redirect(`/dashboard/${user.role === "PROFESSIONAL" ? "pro" : "admin"}`);
  const [bookings, history, favorites, payments, notifications, { booking: bookingMessage }] = await Promise.all([
    prisma.booking.findMany({
      where: { clientId: user.id, status: "CONFIRMED", date: { gte: new Date() } },
      include: { salon: { select: { name: true, slug: true, address: true, city: true } }, service: true },
      orderBy: { date: "asc" },
    }),
    prisma.booking.findMany({
      where: {
        clientId: user.id,
        OR: [
          { status: { in: ["COMPLETED", "CANCELLED", "NO_SHOW", "REFUSED"] } },
          { status: "CONFIRMED", date: { lt: new Date() } },
        ],
      },
      include: { salon: { select: { name: true, slug: true } }, service: true },
      orderBy: { date: "desc" },
      take: 20,
    }),
    prisma.favorite.findMany({
      where: { userId: user.id },
      include: { salon: { select: { name: true, slug: true, city: true, coverUrl: true, rating: true } } },
      orderBy: { salon: { name: "asc" } },
    }),
    prisma.payment.findMany({
      where: { booking: { clientId: user.id } },
      include: { booking: { include: { salon: { select: { name: true } }, service: { select: { name: true } } } } },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    searchParams,
  ]);
  const cards = [
    { label: "Réservations", icon: CalendarDays, href: "#reservations" },
    { label: "Historique", icon: CalendarDays, href: "#historique" },
    { label: "Favoris", icon: Heart, href: "#favoris" },
    { label: "Paiements", icon: ReceiptText, href: "#paiements" },
    { label: "Profil", icon: UserRound, href: "#profil" },
  ];
  return (
    <main className="min-h-screen bg-[#f4f3ef]">
      <header className="border-b border-black/5 bg-white">
        <div className="mx-auto flex h-20 max-w-[1380px] items-center justify-between px-5 lg:px-10">
          <Link href="/" className="font-display text-3xl font-bold">Beauty<span className="text-[#b66f67]">Book</span></Link>
          <div className="flex items-center gap-3">
            <NotificationsBell notifications={notifications.map((notification) => ({
              ...notification,
              createdAt: notification.createdAt.toISOString(),
            }))} />
            <div className="rounded-full bg-[#171717] px-4 py-2 text-sm font-bold text-white">{user.name}</div>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-[1380px] px-5 py-10 lg:px-10">
        <p className="text-sm text-black/50">Bonjour,</p>
        <h1 className="mt-1 font-display text-5xl font-semibold">{user.name}</h1>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {cards.map((item) => (
            <Link key={item.label} href={item.href} className="flex min-h-36 flex-col justify-between rounded-2xl bg-white p-6 text-left shadow-sm transition hover:-translate-y-1 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b66f67]">
              <item.icon size={22} className="text-[#b66f67]" />
              <span className="font-display text-2xl font-bold">{item.label}</span>
            </Link>
          ))}
        </div>
        <section id="reservations" className="mt-8 scroll-mt-8 rounded-2xl bg-white p-6">
          <h2 className="font-display text-3xl font-semibold">Prochains rendez-vous</h2>
          {bookingMessage === "cancelled" && <p role="status" className="mt-4 rounded-xl bg-green-50 p-3 text-sm text-green-800">Le rendez-vous a été annulé.</p>}
          {bookingMessage === "not-cancellable" && <p role="alert" className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Ce rendez-vous ne peut plus être annulé depuis votre espace.</p>}
          {bookings.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-black/15 py-14 text-center">
              <p className="font-semibold">Aucun rendez-vous prévu</p>
              <p className="mt-1 text-sm text-black/50">Découvrez les salons disponibles près de chez vous.</p>
              <Link href="/discover" className="mt-5 inline-block rounded-full bg-[#171717] px-5 py-3 text-sm font-bold text-white">Découvrir les salons</Link>
            </div>
          ) : (
            <div className="mt-6 space-y-3">
              {bookings.map((booking) => (
                <article key={booking.id} className="flex flex-col justify-between gap-4 rounded-xl border border-black/8 p-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="font-semibold">{booking.service.name} · {booking.salon.name}</p>
                    <p className="mt-1 text-sm text-black/55">{new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeStyle: "short", timeZone: "Europe/Paris" }).format(booking.date)}</p>
                    <p className="mt-1 text-xs text-black/45">{booking.salon.address}, {booking.salon.city} · {booking.price ?? booking.service.price} €</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Link href={`/salons/${booking.salon.slug}`} className="text-sm font-bold text-[#9b554f] hover:underline">Voir le salon</Link>
                    <form action={cancelBooking.bind(null, booking.id)}>
                      <button type="submit" className="rounded-full border border-red-200 px-4 py-2 text-xs font-bold text-red-700 hover:bg-red-50">Annuler</button>
                    </form>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
        <section id="historique" className="mt-8 scroll-mt-8 rounded-2xl bg-white p-6">
          <h2 className="font-display text-3xl font-semibold">Historique</h2>
          {history.length === 0 ? (
            <p className="mt-5 rounded-xl border border-dashed border-black/15 py-10 text-center text-sm text-black/50">Aucune réservation passée.</p>
          ) : (
            <div className="mt-5 space-y-3">
              {history.map((booking) => {
                const labels = {
                  COMPLETED: "Terminée",
                  CANCELLED: "Annulée",
                  NO_SHOW: "Absence",
                  REFUSED: "Refusée",
                  CONFIRMED: "Passée",
                  PENDING_PAYMENT: "En attente",
                };
                return (
                  <article key={booking.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-black/8 p-4">
                    <div>
                      <p className="font-semibold">{booking.service.name} · {booking.salon.name}</p>
                      <p className="mt-1 text-sm text-black/55">{new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Paris" }).format(booking.date)}</p>
                    </div>
                    <span className="rounded-full bg-[#f4f3ef] px-3 py-1 text-xs font-bold">{labels[booking.status]}</span>
                  </article>
                );
              })}
            </div>
          )}
        </section>
        <div className="mt-8 grid gap-8 lg:grid-cols-2">
          <section id="favoris" className="scroll-mt-8 rounded-2xl bg-white p-6">
            <h2 className="font-display text-3xl font-semibold">Mes salons favoris</h2>
            {favorites.length === 0 ? (
              <p className="mt-5 rounded-xl border border-dashed border-black/15 py-10 text-center text-sm text-black/50">Ajoutez un salon à vos favoris depuis sa fiche.</p>
            ) : (
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {favorites.map((favorite) => (
                  <Link key={favorite.salonId} href={`/salons/${favorite.salon.slug}`} className="overflow-hidden rounded-xl border border-black/8">
                    {favorite.salon.coverUrl && (
                      <div className="relative h-28">
                        <Image src={favorite.salon.coverUrl} alt={favorite.salon.name} fill sizes="(max-width: 640px) 100vw, 25vw" className="object-cover" />
                      </div>
                    )}
                    <div className="p-4">
                      <p className="font-semibold">{favorite.salon.name}</p>
                      <p className="mt-1 text-xs text-black/50">{favorite.salon.city} · {favorite.salon.rating}/5</p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
          <section id="paiements" className="scroll-mt-8 rounded-2xl bg-white p-6">
            <h2 className="font-display text-3xl font-semibold">Mes paiements</h2>
            {payments.length === 0 ? (
              <p className="mt-5 rounded-xl border border-dashed border-black/15 py-10 text-center text-sm text-black/50">Aucun paiement enregistré. Le paiement en ligne n’est pas encore disponible.</p>
            ) : (
              <div className="mt-5 space-y-3">
                {payments.map((payment) => (
                  <article key={payment.id} className="rounded-xl border border-black/8 p-4">
                    <p className="font-semibold">{payment.booking.service.name} · {payment.booking.salon.name}</p>
                    <p className="mt-1 text-sm text-black/55">{new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeZone: "Europe/Paris" }).format(payment.createdAt)}</p>
                    <p className="mt-2 text-sm font-bold">{new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(payment.amount)} · {payment.status}</p>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
        <section id="profil" className="mt-8 scroll-mt-8 rounded-2xl bg-white p-6">
          <h2 className="font-display text-3xl font-semibold">Mon profil</h2>
          <dl className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-black/50">Nom</dt>
              <dd className="mt-1 font-semibold">{user.name}</dd>
            </div>
            <div>
              <dt className="text-sm text-black/50">Adresse e-mail</dt>
              <dd className="mt-1 font-semibold">{user.email}</dd>
            </div>
          </dl>
        </section>
      </div>
    </main>
  );
}
