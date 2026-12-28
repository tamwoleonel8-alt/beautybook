import Link from "next/link";
import { Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { getSession } from "@/app/lib/auth";
import { prisma } from "@/lib/prisma";
import ConfirmSubmitButton from "../../../ConfirmSubmitButton";
import { createService, deleteService, setServiceActive, updateService } from "../../actions";

export const dynamic = "force-dynamic";

const formErrors: Record<string, string> = {
  "service-invalid": "Vérifiez les champs : le prix doit être supérieur à 0 € et la durée, si renseignée, comprise entre 5 minutes et 24 heures.",
  "service-category": "La catégorie sélectionnée n’est plus disponible. Choisissez-en une autre.",
  "service-not-found": "Cette prestation n’existe plus.",
  "service-in-use": "Cette prestation est liée à au moins une réservation et ne peut pas être supprimée. Vous pouvez toutefois modifier ses informations.",
};

const currency = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });

export default async function SalonServicesPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ error?: string; setup?: string; added?: string; updated?: string; deleted?: string; visibility?: string }>;
}) {
  const user = await getSession();
  if (!user) redirect("/login");
  if (user.role !== Role.PROFESSIONAL) {
    redirect(user.role === Role.ADMIN ? "/dashboard/admin" : "/dashboard/client");
  }

  const [{ slug }, { error, setup, added, updated, deleted, visibility }, categories] = await Promise.all([
    params,
    searchParams,
    prisma.category.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const salon = await prisma.salon.findFirst({
    where: { slug, ownerId: user.id },
    include: { services: { orderBy: { name: "asc" }, include: { category: true } } },
  });
  if (!salon) redirect("/dashboard/pro");

  return (
    <main className="min-h-screen bg-[#f4f3ef] px-5 py-10">
      <div className="mx-auto max-w-5xl">
        <Link href="/dashboard/pro" className="text-sm font-bold text-[#9b554f] hover:underline">← Retour à l’espace professionnel</Link>
        <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#b66f67]">Prestations et tarifs</p>
            <h1 className="mt-2 font-display text-4xl font-semibold sm:text-5xl">{salon.name}</h1>
          </div>
          <div className="flex flex-wrap gap-4">
            <Link href={`/dashboard/pro/salons/${salon.slug}/availability`} className="text-sm font-bold text-[#9b554f] hover:underline">Configurer les horaires</Link>
            <Link href={`/salons/${salon.slug}`} className="text-sm font-bold text-[#9b554f] hover:underline">Voir la fiche publique</Link>
          </div>
        </div>

        {setup === "1" && <p role="status" className="mt-6 rounded-xl bg-green-50 px-4 py-3 text-sm font-semibold text-green-800">Votre fiche est créée. Ajoutez vos prestations et leurs tarifs pour la compléter.</p>}
        {added === "1" && <p role="status" className="mt-6 rounded-xl bg-green-50 px-4 py-3 text-sm font-semibold text-green-800">La prestation a été ajoutée à votre grille tarifaire.</p>}
        {updated === "1" && <p role="status" className="mt-6 rounded-xl bg-green-50 px-4 py-3 text-sm font-semibold text-green-800">La prestation a été modifiée.</p>}
        {deleted === "1" && <p role="status" className="mt-6 rounded-xl bg-green-50 px-4 py-3 text-sm font-semibold text-green-800">La prestation a été supprimée.</p>}
        {visibility === "false" && <p role="status" className="mt-6 rounded-xl bg-green-50 px-4 py-3 text-sm font-semibold text-green-800">La prestation est maintenant masquée de votre fiche publique.</p>}
        {visibility === "true" && <p role="status" className="mt-6 rounded-xl bg-green-50 px-4 py-3 text-sm font-semibold text-green-800">La prestation est de nouveau visible sur votre fiche publique.</p>}
        {error && formErrors[error] && <p role="alert" className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{formErrors[error]}</p>}

        <section className="mt-8 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
          <h2 className="font-display text-3xl font-semibold">Ajouter une prestation</h2>
          <form action={createService.bind(null, salon.slug)} className="mt-6 grid gap-5 sm:grid-cols-2">
            <label className="block text-sm font-semibold">
              Nom de la prestation
              <input name="name" required minLength={2} maxLength={100} placeholder="Ex. Coupe et brushing" className="mt-2 w-full rounded-xl border border-black/10 px-4 py-3 outline-none focus:border-[#b66f67]" />
            </label>
            <label className="block text-sm font-semibold">
              Catégorie <span className="font-normal text-black/45">(facultatif)</span>
              <select name="categoryId" defaultValue="" className="mt-2 w-full rounded-xl border border-black/10 bg-white px-4 py-3 outline-none focus:border-[#b66f67]">
                <option value="">Sans catégorie</option>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
            </label>
            <label className="block text-sm font-semibold sm:col-span-2">
              Description
              <textarea name="description" required minLength={5} maxLength={500} rows={3} placeholder="Décrivez ce qui est compris dans la prestation." className="mt-2 w-full resize-y rounded-xl border border-black/10 px-4 py-3 outline-none focus:border-[#b66f67]" />
            </label>
            <label className="block text-sm font-semibold">
              Prix (€)
              <input name="price" type="number" required min="0.01" step="0.01" placeholder="45,00" className="mt-2 w-full rounded-xl border border-black/10 px-4 py-3 outline-none focus:border-[#b66f67]" />
            </label>
            <label className="block text-sm font-semibold">
              Durée (minutes)
              <input name="duration" type="number" min="5" max="1440" step="1" placeholder="Facultative" className="mt-2 w-full rounded-xl border border-black/10 px-4 py-3 outline-none focus:border-[#b66f67]" />
              <span className="mt-1 block text-xs font-normal text-black/45">Laissez vide si la durée n’est pas définie.</span>
            </label>
            <div className="sm:col-span-2 sm:flex sm:justify-end">
              <button type="submit" className="w-full rounded-full bg-[#171717] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#b66f67] sm:w-auto">Ajouter à ma grille tarifaire</button>
            </div>
          </form>
        </section>

        <section className="mt-8 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-3xl font-semibold">Votre grille tarifaire</h2>
              <p className="mt-1 text-sm text-black/55">{salon.services.length} prestation{salon.services.length === 1 ? "" : "s"}</p>
            </div>
          </div>
          {salon.services.length === 0 ? (
            <p className="mt-6 rounded-xl border border-dashed border-black/15 px-5 py-10 text-center text-sm text-black/55">Aucune prestation pour le moment. Ajoutez votre première prestation avec son prix et sa durée.</p>
          ) : (
            <div className="mt-6 divide-y divide-black/8">
              {salon.services.map((service) => (
                <article key={service.id} className="py-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold">{service.name}</h3>
                        {service.category && <span className="rounded-full bg-[#f4f3ef] px-3 py-1 text-xs text-black/60">{service.category.name}</span>}
                        <span className={`rounded-full px-3 py-1 text-xs font-bold ${service.active ? "bg-green-50 text-green-700" : "bg-black/5 text-black/55"}`}>{service.active ? "Visible" : "Masquée"}</span>
                      </div>
                      <p className="mt-1 text-sm text-black/55">{service.description}</p>
                      <p className="mt-2 text-xs text-black/45">{service.duration !== null ? `${service.duration} min` : "Durée non renseignée"}</p>
                    </div>
                    <p className="font-display text-3xl font-bold">{currency.format(service.price)}</p>
                  </div>
                  <details className="mt-4 rounded-xl bg-[#f4f3ef] p-4">
                    <summary className="cursor-pointer text-sm font-bold text-[#9b554f]">Modifier la prestation</summary>
                    <div className="mt-4 flex flex-col gap-4">
                      <form action={setServiceActive.bind(null, salon.slug)}>
                        <input type="hidden" name="serviceId" value={service.id} />
                        <input type="hidden" name="active" value={service.active ? "false" : "true"} />
                        <button type="submit" className="rounded-full border border-black/15 px-5 py-3 text-sm font-bold hover:border-[#b66f67]">
                          {service.active ? "Masquer cette prestation" : "Réactiver cette prestation"}
                        </button>
                      </form>
                      <form action={updateService.bind(null, salon.slug)} className="grid gap-4 sm:grid-cols-2">
                        <input type="hidden" name="serviceId" value={service.id} />
                        <label className="block text-sm font-semibold">
                          Nom
                          <input name="name" required minLength={2} maxLength={100} defaultValue={service.name} className="mt-2 w-full rounded-xl border border-black/10 bg-white px-4 py-3 outline-none focus:border-[#b66f67]" />
                        </label>
                        <label className="block text-sm font-semibold">
                          Catégorie
                          <select name="categoryId" defaultValue={service.categoryId ?? ""} className="mt-2 w-full rounded-xl border border-black/10 bg-white px-4 py-3">
                            <option value="">Sans catégorie</option>
                            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                          </select>
                        </label>
                        <label className="block text-sm font-semibold sm:col-span-2">
                          Description
                          <textarea name="description" required minLength={5} maxLength={500} rows={3} defaultValue={service.description} className="mt-2 w-full rounded-xl border border-black/10 bg-white px-4 py-3 outline-none focus:border-[#b66f67]" />
                        </label>
                        <label className="block text-sm font-semibold">
                          Prix (€)
                          <input name="price" type="number" required min="0.01" step="0.01" defaultValue={service.price} className="mt-2 w-full rounded-xl border border-black/10 bg-white px-4 py-3 outline-none focus:border-[#b66f67]" />
                        </label>
                        <label className="block text-sm font-semibold">
                          Durée (minutes)
                          <input name="duration" type="number" min="5" max="1440" step="1" defaultValue={service.duration ?? ""} className="mt-2 w-full rounded-xl border border-black/10 bg-white px-4 py-3 outline-none focus:border-[#b66f67]" />
                        </label>
                        <div className="sm:col-span-2">
                          <button type="submit" className="rounded-full bg-[#171717] px-5 py-3 text-sm font-bold text-white hover:bg-[#b66f67]">Enregistrer</button>
                        </div>
                      </form>
                      <form action={deleteService.bind(null, salon.slug)} className="border-t border-black/10 pt-4">
                        <input type="hidden" name="serviceId" value={service.id} />
                        <ConfirmSubmitButton
                          confirmation={`Supprimer définitivement la prestation « ${service.name} » ?`}
                          className="rounded-full border border-red-200 px-5 py-3 text-sm font-bold text-red-700 hover:bg-red-50"
                        >
                          Supprimer
                        </ConfirmSubmitButton>
                      </form>
                    </div>
                  </details>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
