import Header from "../../components/Header";
import Link from "next/link";
import Image from "next/image";
import { prisma } from "@/lib/prisma";
import { Clock3, MapPin, Star } from "lucide-react";
import { notFound } from "next/navigation";
import { BOOKING_HORIZON_DAYS, getAvailableBookingStarts, getParisDateString, getParisDayBounds, getParisWeekday, isValidDateString, addCalendarDays } from "@/lib/booking-time";
import { createBooking, createReview } from "./actions";
import { getSession } from "@/app/lib/auth";
import SalonActions from "./SalonActions";

export const dynamic = "force-dynamic";

const dateFormatter = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Europe/Paris",
  weekday: "short",
  day: "numeric",
  month: "short",
});
const timeFormatter = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Europe/Paris",
  hour: "2-digit",
  minute: "2-digit",
});

export default async function SalonPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ service?: string; date?: string; booking?: string; review?: string }>;
}) {
  const [{ slug }, query, user] = await Promise.all([params, searchParams, getSession()]);
  const salon = await prisma.salon.findFirst({
    where: { slug, verified: true, active: true },
    include: {
      services: { where: { active: true }, orderBy: { name: "asc" } },
      categories: { include: { category: true } },
      photos: { orderBy: { position: "asc" } },
      reviews: {
        orderBy: { createdAt: "desc" },
        include: { author: { select: { name: true } } },
      },
    },
  });
  if (!salon) notFound();
  const isFavorite = user
    ? await prisma.favorite.findUnique({
        where: { userId_salonId: { userId: user.id, salonId: salon.id } },
        select: { userId: true },
      }) !== null
    : false;
  const hasReview = user ? salon.reviews.some((review) => review.authorId === user.id) : false;
  const completedBookingCount = user
    ? await prisma.booking.count({
        where: { clientId: user.id, salonId: salon.id, status: "COMPLETED" },
      })
    : 0;
  const canReview = completedBookingCount > 0 && !hasReview;

  const today = getParisDateString(new Date());
  const requestedDate = query.date && isValidDateString(query.date) ? query.date : today;
  const maxDate = addCalendarDays(today, BOOKING_HORIZON_DAYS);
  const selectedDate = requestedDate < today ? today : requestedDate > maxDate ? maxDate : requestedDate;
  const selectedService = salon.services.find((service) => service.id === query.service) ?? salon.services[0];
  const durationMinutes = selectedService?.duration ?? salon.defaultBookingDuration;
  const weekday = getParisWeekday(selectedDate);
  const [periods, bounds] = selectedService
    ? await Promise.all([
        prisma.weeklyAvailability.findMany({
          where: { salonId: salon.id, dayOfWeek: weekday },
          orderBy: { startTime: "asc" },
        }),
        Promise.resolve(getParisDayBounds(selectedDate)),
      ])
    : [[], null];
  const busyBlocks = bounds
    ? await prisma.bookingTimeBlock.findMany({
        where: { salonId: salon.id, startsAt: { gte: bounds.start, lt: bounds.end } },
        select: { startsAt: true },
      })
    : [];
  const availableStarts = selectedService
    ? getAvailableBookingStarts({
        date: selectedDate,
        periods,
        durationMinutes,
        busyBlocks: new Set(busyBlocks.map(({ startsAt }) => startsAt.getTime())),
      })
    : [];
  const bookingAction = createBooking.bind(null, salon.slug);

  return (
    <main className="pb-20">
      <Header />
      <div className="mx-auto max-w-[1380px] px-5 pt-28 lg:px-10">
        <div className="relative aspect-[16/6] min-h-[360px] overflow-hidden rounded-3xl">
          {salon.photos[0]?.url || salon.coverUrl ? (
            <Image src={salon.photos[0]?.url ?? salon.coverUrl ?? ""} alt={salon.name} fill priority sizes="100vw" className="object-cover" />
          ) : null}
          <SalonActions slug={salon.slug} isFavorite={isFavorite} />
        </div>
        <div className="grid gap-10 pt-8 lg:grid-cols-[1fr_380px]">
          <div>
            <div className="flex items-start justify-between">
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-[#b66f67]">{salon.categories.map((item) => item.category.name).join(" · ")}</p>
                <h1 className="font-display text-5xl font-semibold">{salon.name}</h1>
                <p className="mt-3 flex items-center gap-2 text-sm text-black/60"><MapPin size={16} /> {salon.address}</p>
              </div>
              <div className="rounded-2xl bg-[#f1f1f1] px-5 py-3 text-center">
                <p className="flex items-center gap-1 text-lg font-bold"><Star size={16} fill="#d9a6a0" className="text-[#d9a6a0]" /> {salon.rating}</p>
                <p className="text-xs text-black/50">{salon.reviewCount} avis</p>
              </div>
            </div>
            <p className="mt-7 max-w-2xl leading-7 text-black/65">{salon.description}</p>
            {salon.photos.length > 0 && (
              <section className="mt-10">
                <h2 className="font-display text-4xl font-semibold">Réalisations</h2>
                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {salon.photos.map((photo, index) => (
                    <Image key={photo.id} src={photo.url} alt={`Réalisation ${index + 1} - ${salon.name}`} width={500} height={500} className="aspect-square w-full rounded-2xl object-cover" />
                  ))}
                </div>
              </section>
            )}
            <h2 className="mt-12 font-display text-4xl font-semibold">Les prestations</h2>
            <div className="mt-5 divide-y divide-black/8 rounded-2xl border border-black/8 bg-white px-6">
              {salon.services.map((service) => (
                <div key={service.id} className="flex items-center justify-between gap-5 py-6">
                  <div>
                    <h3 className="font-semibold">{service.name}</h3>
                    <p className="mt-1 text-sm text-black/55">{service.description}</p>
                    {service.duration !== null && <p className="mt-2 flex items-center gap-1 text-xs text-black/50"><Clock3 size={13} /> {service.duration} min</p>}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-display text-2xl font-bold">{service.price} €</p>
                    <Link href={`/salons/${salon.slug}?service=${service.id}#reservation`} className="mt-2 inline-block rounded-full bg-[#171717] px-4 py-2 text-xs font-bold text-white hover:bg-[#b66f67]">Choisir</Link>
                  </div>
                </div>
              ))}
            </div>
            <section className="mt-12">
              <h2 className="font-display text-4xl font-semibold">Avis clients</h2>
              {query.review === "success" && <p role="status" className="mt-5 rounded-xl bg-green-50 p-3 text-sm font-semibold text-green-800">Votre avis a bien été publié.</p>}
              {query.review === "exists" && <p role="alert" className="mt-5 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Vous avez déjà publié un avis pour ce salon.</p>}
              {query.review === "invalid" && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-800">Votre avis doit contenir entre 10 et 1000 caractères et une note de 1 à 5.</p>}
              {query.review === "not-eligible" && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-800">Vous ne pouvez publier un avis qu’après un rendez-vous terminé dans ce salon.</p>}
              {salon.reviews.length === 0 ? (
                <p className="mt-5 rounded-xl border border-dashed border-black/15 py-8 text-center text-sm text-black/55">Aucun avis pour le moment.</p>
              ) : (
                <div className="mt-5 space-y-3">
                  {salon.reviews.map((review) => (
                    <article key={review.id} className="rounded-2xl border border-black/8 bg-white p-5">
                      <div className="flex items-center justify-between gap-4">
                        <p className="font-semibold">{review.author.name}</p>
                        <p className="flex items-center gap-1 text-sm font-bold"><Star size={15} fill="#d9a6a0" className="text-[#d9a6a0]" /> {review.rating}/5</p>
                      </div>
                      <p className="mt-3 text-sm leading-6 text-black/65">{review.comment}</p>
                    </article>
                  ))}
                </div>
              )}
              {user?.role === "CLIENT" && canReview && (
                <form action={createReview.bind(null, salon.slug)} className="mt-5 rounded-2xl border border-black/8 bg-white p-5">
                  <h3 className="font-display text-2xl font-semibold">Votre avis</h3>
                  <label className="mt-4 block text-sm font-semibold">
                    Note
                    <select name="rating" required defaultValue="5" className="mt-2 rounded-xl border border-black/10 px-4 py-3">
                      {[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating}/5</option>)}
                    </select>
                  </label>
                  <label className="mt-4 block text-sm font-semibold">
                    Commentaire
                    <textarea name="comment" required minLength={10} maxLength={1000} rows={4} placeholder="Votre expérience avec ce salon..." className="mt-2 w-full rounded-xl border border-black/10 px-4 py-3" />
                  </label>
                  <button type="submit" className="mt-4 rounded-full bg-[#171717] px-5 py-3 text-sm font-bold text-white">Publier mon avis</button>
                </form>
              )}
            </section>
          </div>
          <aside id="reservation" className="h-fit rounded-2xl border border-black/8 bg-white p-6 shadow-sm lg:sticky lg:top-28">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#b66f67]">Réservation</p>
            <h2 className="mt-2 font-display text-3xl font-semibold">Choisissez un créneau</h2>
            {query.booking === "success" && <p role="status" className="mt-4 rounded-xl bg-green-50 p-3 text-sm font-semibold text-green-800">Votre rendez-vous est confirmé. Retrouvez-le dans votre espace client.</p>}
            {query.booking === "taken" && <p role="alert" className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Ce créneau vient d’être réservé. Choisissez-en un autre.</p>}
            {query.booking === "invalid" && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">Ce créneau n’est plus disponible ou n’est pas valide.</p>}
            {salon.services.length === 0 ? (
              <p className="mt-5 rounded-xl bg-[#f4f3ef] p-4 text-sm text-black/55">Aucune prestation n’est encore proposée.</p>
            ) : (
              <>
                <form method="get" action={`/salons/${salon.slug}`} className="mt-5 space-y-3">
                  <label className="block text-xs font-semibold text-black/60">
                    Prestation
                    <select name="service" defaultValue={selectedService?.id} className="mt-1 w-full rounded-xl border border-black/10 bg-white px-3 py-3 text-sm text-black">
                      {salon.services.map((service) => (
                        <option key={service.id} value={service.id}>{service.name} · {service.price} €</option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-xs font-semibold text-black/60">
                    Date
                    <input name="date" type="date" required min={today} max={maxDate} defaultValue={selectedDate} className="mt-1 w-full rounded-xl border border-black/10 bg-white px-3 py-3 text-sm text-black" />
                  </label>
                  <button type="submit" className="w-full rounded-full border border-black/15 py-3 text-sm font-bold transition hover:border-[#b66f67]">Voir les disponibilités</button>
                </form>
                <p className="mt-5 text-sm font-semibold">{dateFormatter.format(new Date(`${selectedDate}T12:00:00.000Z`))}</p>
                {availableStarts.length === 0 ? (
                  <p className="mt-3 rounded-xl bg-[#f4f3ef] p-4 text-sm text-black/55">Aucun créneau disponible à cette date. Essayez un autre jour.</p>
                ) : (
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {availableStarts.map((startsAt) => (
                      <form key={startsAt.toISOString()} action={bookingAction}>
                        <input type="hidden" name="serviceId" value={selectedService.id} />
                        <input type="hidden" name="date" value={selectedDate} />
                        <input type="hidden" name="startsAt" value={startsAt.toISOString()} />
                        <button type="submit" className="w-full rounded-lg border border-black/10 py-3 text-sm hover:border-[#b66f67]">{timeFormatter.format(startsAt)}</button>
                      </form>
                    ))}
                  </div>
                )}
                <p className="mt-4 text-center text-xs text-black/45">Confirmation immédiate, sans paiement en ligne. Durée réservée : {durationMinutes} min.</p>
              </>
            )}
          </aside>
        </div>
      </div>
    </main>
  );
}
