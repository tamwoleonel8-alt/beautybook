import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/app/lib/auth";
import { CalendarDays, Heart, ReceiptText, UserRound } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { cancelBooking } from "@/app/salons/[slug]/actions";

export const dynamic = "force-dynamic";

export default async function ClientDashboard({ searchParams }: { searchParams: Promise<{ booking?: string }> }) {
  const user = await getSession();
  if (!user) redirect("/login");
  if (user.role !== "CLIENT") redirect(`/dashboard/${user.role === "PROFESSIONAL" ? "pro" : "admin"}`);
  const [bookings, { booking: bookingMessage }] = await Promise.all([
    prisma.booking.findMany({
      where: { clientId: user.id, status: "CONFIRMED", date: { gte: new Date() } },
      include: { salon: { select: { name: true, slug: true, address: true, city: true } }, service: true },
      orderBy: { date: "asc" },
    }),
    searchParams,
  ]);
  return (
    <main className="min-h-screen bg-[#f4f3ef]">
      <header className="border-b border-black/5 bg-white">
        <div className="mx-auto flex h-20 max-w-[1380px] items-center justify-between px-5 lg:px-10">
          <Link href="/" className="font-display text-3xl font-bold">Beauty<span className="text-[#b66f67]">Book</span></Link>
          <div className="rounded-full bg-[#171717] px-4 py-2 text-sm font-bold text-white">{user.name}</div>
        </div>
      </header>
      <div className="mx-auto max-w-[1380px] px-5 py-10 lg:px-10">
        <p className="text-sm text-black/50">Bonjour,</p>
        <h1 className="mt-1 font-display text-5xl font-semibold">{user.name}</h1>
        <div className="mt-8 grid gap-4 md:grid-cols-4">
          {[{ label: "Réservations", icon: CalendarDays }, { label: "Favoris", icon: Heart }, { label: "Paiements", icon: ReceiptText }, { label: "Profil", icon: UserRound }].map((item) => (
            <button key={item.label} className="flex min-h-36 flex-col justify-between rounded-2xl bg-white p-6 text-left shadow-sm transition hover:-translate-y-1">
              <item.icon size={22} className="text-[#b66f67]" />
              <span className="font-display text-2xl font-bold">{item.label}</span>
            </button>
          ))}
        </div>
        <section className="mt-8 rounded-2xl bg-white p-6">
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
      </div>
    </main>
  );
}
