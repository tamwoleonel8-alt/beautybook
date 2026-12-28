import Link from "next/link";
import Image from "next/image";
import { Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { getSession } from "@/app/lib/auth";
import { prisma } from "@/lib/prisma";
import { approveSalon, rejectSalon } from "../actions";

export const dynamic = "force-dynamic";

type ModerationStatus = "pending" | "approved" | "rejected";

const statusLabels: Record<ModerationStatus, string> = {
  pending: "À examiner",
  approved: "Approuvés",
  rejected: "Refusés",
};

const pageMessages: Record<string, string> = {
  invalid: "La demande de modération est invalide.",
  "not-found": "Ce salon n’existe plus.",
  reason: "Indiquez un motif de refus d’au moins 10 caractères.",
};

export default async function AdminSalonsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; error?: string; approved?: string; rejected?: string }>;
}) {
  const user = await getSession();
  if (!user) redirect("/login");
  if (user.role !== Role.ADMIN) {
    redirect(`/dashboard/${user.role === Role.PROFESSIONAL ? "pro" : "client"}`);
  }

  const params = await searchParams;
  const status: ModerationStatus = params.status === "approved" || params.status === "rejected" ? params.status : "pending";
  const where = status === "approved"
    ? { verified: true }
    : status === "rejected"
      ? { verified: false, moderationReason: { not: null } }
      : { verified: false, moderationReason: null };

  const [pendingCount, approvedCount, rejectedCount, salons] = await Promise.all([
    prisma.salon.count({ where: { verified: false, moderationReason: null } }),
    prisma.salon.count({ where: { verified: true } }),
    prisma.salon.count({ where: { verified: false, moderationReason: { not: null } } }),
    prisma.salon.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        owner: { select: { name: true, email: true } },
        categories: { include: { category: true } },
        photos: { orderBy: { position: "asc" } },
        services: { orderBy: { name: "asc" } },
      },
    }),
  ]);
  const counts: Record<ModerationStatus, number> = {
    pending: pendingCount,
    approved: approvedCount,
    rejected: rejectedCount,
  };

  return (
    <main className="min-h-screen bg-[#f4f3ef] px-5 py-10 md:px-10">
      <div className="mx-auto max-w-[1380px]">
        <Link href="/dashboard/admin" className="text-sm font-bold text-[#9b554f] hover:underline">← Retour à l’administration</Link>
        <p className="mt-6 text-xs font-bold uppercase tracking-[0.18em] text-[#b66f67]">Modération</p>
        <h1 className="mt-2 font-display text-5xl font-semibold">Validation des salons</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-black/55">Vérifiez les informations, les réalisations et les prestations avant de rendre un salon visible aux clients.</p>

        {params.approved === "1" && <p role="status" className="mt-6 rounded-xl bg-green-50 px-4 py-3 text-sm font-semibold text-green-800">Le salon a été approuvé et publié.</p>}
        {params.rejected === "1" && <p role="status" className="mt-6 rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">Le salon a été refusé. Le prestataire peut consulter le motif depuis son tableau de bord.</p>}
        {params.error && pageMessages[params.error] && <p role="alert" className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{pageMessages[params.error]}</p>}

        <nav aria-label="Statut des salons" className="mt-8 flex flex-wrap gap-2">
          {(Object.keys(statusLabels) as ModerationStatus[]).map((item) => (
            <Link
              key={item}
              href={`/dashboard/admin/salons?status=${item}`}
              aria-current={status === item ? "page" : undefined}
              className={`rounded-full px-5 py-3 text-sm font-bold ${status === item ? "bg-[#171717] text-white" : "bg-white text-[#171717] hover:bg-black/5"}`}
            >
              {statusLabels[item]} ({counts[item]})
            </Link>
          ))}
        </nav>

        {salons.length === 0 ? (
          <section className="mt-6 rounded-2xl bg-white p-10 text-center">
            <h2 className="font-display text-3xl font-semibold">Aucun salon {status === "pending" ? "à examiner" : status === "approved" ? "approuvé" : "refusé"}</h2>
          </section>
        ) : (
          <div className="mt-6 grid gap-6 xl:grid-cols-2">
            {salons.map((salon) => (
              <article key={salon.id} className="overflow-hidden rounded-2xl bg-white shadow-sm">
                <div className="grid gap-1 sm:grid-cols-[1.2fr_1fr]">
                  {salon.photos[0]?.url || salon.coverUrl ? (
                    <Image
                      src={salon.photos[0]?.url ?? salon.coverUrl ?? ""}
                      alt={`Établissement ${salon.name}`}
                      width={800}
                      height={560}
                      className="h-56 w-full object-cover sm:h-full"
                    />
                  ) : (
                    <div className="flex h-56 items-center justify-center bg-[#f4f3ef] text-sm text-black/45 sm:h-full">Aucune photo de couverture</div>
                  )}
                  <div className="grid grid-cols-2 gap-1">
                    {salon.photos.slice(1, 5).map((photo, index) => (
                      <Image key={photo.id} src={photo.url} alt={`Réalisation ${index + 2} de ${salon.name}`} width={300} height={112} className="h-28 w-full object-cover sm:h-28" />
                    ))}
                  </div>
                </div>
                <div className="p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="font-display text-3xl font-semibold">{salon.name}</h2>
                      <p className="mt-1 text-sm text-black/55">{salon.address}, {salon.postalCode} {salon.city}</p>
                    </div>
                    {salon.verified && <Link href={`/salons/${salon.slug}`} className="text-sm font-bold text-[#9b554f] hover:underline">Aperçu public</Link>}
                  </div>
                  <p className="mt-4 text-sm leading-6 text-black/65">{salon.description}</p>
                  <p className="mt-3 text-xs text-black/50">Propriétaire : {salon.owner.name} · {salon.owner.email}</p>
                  <p className="mt-2 text-xs text-black/50">Catégories : {salon.categories.map(({ category }) => category.name).join(", ") || "Aucune"}</p>

                  <div className="mt-5 border-t border-black/8 pt-4">
                    <h3 className="text-sm font-bold">Prestations et tarifs ({salon.services.length})</h3>
                    {salon.services.length > 0 ? (
                      <ul className="mt-2 space-y-2">
                        {salon.services.map((service) => (
                          <li key={service.id} className="flex justify-between gap-4 text-sm">
                            <span>{service.name}{service.duration !== null ? ` · ${service.duration} min` : ""}</span>
                            <strong className="shrink-0">{new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(service.price)}</strong>
                          </li>
                        ))}
                      </ul>
                    ) : <p className="mt-2 text-sm text-black/50">Aucune prestation renseignée.</p>}
                  </div>

                  {status === "rejected" && salon.moderationReason && (
                    <p className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">Motif du refus : {salon.moderationReason}</p>
                  )}
                  {status !== "approved" && (
                    <div className="mt-6 grid gap-4 border-t border-black/8 pt-5">
                      <form action={approveSalon}>
                        <input type="hidden" name="salonId" value={salon.id} />
                        <button type="submit" className="w-full rounded-full bg-[#171717] px-5 py-3 text-sm font-bold text-white transition hover:bg-green-700">Approuver et publier</button>
                      </form>
                      <form action={rejectSalon} className="space-y-3">
                        <input type="hidden" name="salonId" value={salon.id} />
                        <label className="block text-sm font-semibold">
                          Motif du refus
                          <textarea name="reason" required minLength={10} maxLength={1000} rows={2} placeholder="Expliquez les modifications attendues." className="mt-2 w-full rounded-xl border border-black/10 px-4 py-3 text-sm outline-none focus:border-[#b66f67]" />
                        </label>
                        <button type="submit" className="w-full rounded-full border border-red-200 px-5 py-3 text-sm font-bold text-red-700 hover:bg-red-50">Refuser avec ce motif</button>
                      </form>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
