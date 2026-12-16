import Link from "next/link";
import { Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { getSession } from "@/app/lib/auth";
import { prisma } from "@/lib/prisma";
import { saveWeeklyAvailability } from "../../actions";

export const dynamic = "force-dynamic";

const days = [
  { value: 1, label: "Lundi" },
  { value: 2, label: "Mardi" },
  { value: 3, label: "Mercredi" },
  { value: 4, label: "Jeudi" },
  { value: 5, label: "Vendredi" },
  { value: 6, label: "Samedi" },
  { value: 7, label: "Dimanche" },
];

const errors: Record<string, string> = {
  duration: "La durée par défaut doit être comprise entre 5 minutes et 24 heures.",
  hours: "Renseignez des horaires valides, avec une heure de fin après l’heure de début.",
  overlap: "Les plages d’une même journée ne doivent pas se chevaucher.",
};

export default async function SalonAvailabilityPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const user = await getSession();
  if (!user) redirect("/login");
  if (user.role !== Role.PROFESSIONAL) {
    redirect(user.role === Role.ADMIN ? "/dashboard/admin" : "/dashboard/client");
  }

  const [{ slug }, { error, saved }] = await Promise.all([params, searchParams]);
  const salon = await prisma.salon.findFirst({
    where: { slug, ownerId: user.id },
    include: { weeklyAvailability: { orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }] } },
  });
  if (!salon) redirect("/dashboard/pro");

  return (
    <main className="min-h-screen bg-[#f4f3ef] px-5 py-10">
      <div className="mx-auto max-w-4xl">
        <Link href="/dashboard/pro" className="text-sm font-bold text-[#9b554f] hover:underline">← Retour à l’espace professionnel</Link>
        <section className="mt-6 rounded-3xl bg-white p-6 shadow-sm sm:p-10">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#b66f67]">Réservations</p>
          <h1 className="mt-2 font-display text-4xl font-semibold sm:text-5xl">Horaires de {salon.name}</h1>
          <p className="mt-3 text-sm leading-6 text-black/55">Définissez vos plages hebdomadaires. Les clients pourront réserver toutes les 15 minutes, dans la limite de vos horaires et de la durée de la prestation.</p>

          {saved === "1" && <p role="status" className="mt-6 rounded-xl bg-green-50 px-4 py-3 text-sm font-semibold text-green-800">Vos disponibilités ont été enregistrées.</p>}
          {error && errors[error] && <p role="alert" className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{errors[error]}</p>}

          <form action={saveWeeklyAvailability.bind(null, salon.slug)} className="mt-8 space-y-6">
            <label className="block max-w-sm text-sm font-semibold">
              Durée par défaut pour les prestations sans durée
              <span className="mt-1 block text-xs font-normal text-black/50">Cette durée sert uniquement à calculer le créneau réservé.</span>
              <div className="mt-2 flex items-center gap-3">
                <input name="defaultBookingDuration" type="number" required min="5" max="1440" step="1" defaultValue={salon.defaultBookingDuration} className="w-full rounded-xl border border-black/10 px-4 py-3 outline-none focus:border-[#b66f67]" />
                <span className="text-sm font-normal text-black/55">minutes</span>
              </div>
            </label>

            <div className="space-y-3">
              {days.map((day) => {
                const periods = salon.weeklyAvailability.filter((period) => period.dayOfWeek === day.value);
                return (
                  <fieldset key={day.value} className="rounded-2xl border border-black/8 p-4">
                    <legend className="px-2 font-semibold">{day.label}</legend>
                    {[0, 1].map((periodIndex) => (
                      <div key={periodIndex} className="mt-3 grid items-center gap-3 sm:grid-cols-[100px_1fr_auto_1fr]">
                        <span className="text-xs text-black/45">Plage {periodIndex + 1}</span>
                        <input
                          aria-label={`${day.label}, plage ${periodIndex + 1}, ouverture`}
                          name={`day-${day.value}-start-${periodIndex}`}
                          type="time"
                          defaultValue={periods[periodIndex]?.startTime ?? ""}
                          className="rounded-xl border border-black/10 px-3 py-2 outline-none focus:border-[#b66f67]"
                        />
                        <span className="text-center text-sm text-black/45">à</span>
                        <input
                          aria-label={`${day.label}, plage ${periodIndex + 1}, fermeture`}
                          name={`day-${day.value}-end-${periodIndex}`}
                          type="time"
                          defaultValue={periods[periodIndex]?.endTime ?? ""}
                          className="rounded-xl border border-black/10 px-3 py-2 outline-none focus:border-[#b66f67]"
                        />
                      </div>
                    ))}
                    <p className="mt-2 text-xs text-black/45">Laissez les deux plages vides pour fermer ce jour.</p>
                  </fieldset>
                );
              })}
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-black/8 pt-6 sm:flex-row sm:justify-between">
              <Link href={`/dashboard/pro/salons/${salon.slug}/services`} className="rounded-full border border-black/15 px-6 py-3 text-center text-sm font-bold">Prestations et tarifs</Link>
              <button type="submit" className="rounded-full bg-[#171717] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#b66f67]">Enregistrer les horaires</button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}
