import Link from "next/link";
import { Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { getSession } from "@/app/lib/auth";
import { prisma } from "@/lib/prisma";
import { createSalon } from "../../salons/actions";
import CityPostalCodePicker from "./CityPostalCodePicker";

export const dynamic = "force-dynamic";

const formErrors: Record<string, string> = {
  invalid: "Vérifiez les informations : tous les champs obligatoires doivent être correctement remplis.",
  category: "La catégorie sélectionnée n’est plus disponible. Choisissez-en une autre.",
  commune: "Sélectionnez une commune dans la liste pour renseigner la ville et son code postal.",
  "commune-unavailable": "La commune n’a pas pu être vérifiée pour le moment. Réessayez dans quelques instants.",
  "photos-count": "Ajoutez entre 5 et 10 photos de réalisations pour créer votre fiche.",
  "photos-size": "Chaque photo doit peser 3 Mo maximum.",
  "photos-type": "Format refusé. Utilisez des photos JPG, PNG ou WebP.",
};

export default async function NewSalonPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await getSession();
  if (!user) redirect("/login");
  if (user.role !== Role.PROFESSIONAL) {
    redirect(user.role === Role.ADMIN ? "/dashboard/admin" : "/dashboard/client");
  }

  const [{ error }, categories] = await Promise.all([
    searchParams,
    prisma.category.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  return (
    <main className="min-h-screen bg-[#f4f3ef] px-5 py-10">
      <div className="mx-auto max-w-3xl">
        <Link href="/dashboard/pro" className="text-sm font-bold text-[#9b554f] hover:underline">← Retour à l’espace professionnel</Link>
        <section className="mt-6 rounded-3xl bg-white p-6 shadow-sm sm:p-10">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#b66f67]">Votre établissement</p>
          <h1 className="mt-2 font-display text-4xl font-semibold sm:text-5xl">Créer la fiche de votre salon</h1>
          <p className="mt-3 text-sm leading-6 text-black/55">Ces informations seront affichées aux clients pour leur permettre de découvrir votre établissement.</p>

          {error && formErrors[error] && (
            <p role="alert" className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{formErrors[error]}</p>
          )}

          <form action={createSalon} className="mt-8 space-y-5">
            <label className="block text-sm font-semibold">
              Nom du salon
              <input name="name" required minLength={2} maxLength={80} className="mt-2 w-full rounded-xl border border-black/10 px-4 py-3 outline-none focus:border-[#b66f67]" />
            </label>

            <label className="block text-sm font-semibold">
              Présentation
              <textarea name="description" required minLength={20} maxLength={2000} rows={5} className="mt-2 w-full resize-y rounded-xl border border-black/10 px-4 py-3 outline-none focus:border-[#b66f67]" />
              <span className="mt-1 block text-xs font-normal text-black/45">Décrivez votre établissement et l’expérience proposée (20 caractères minimum).</span>
            </label>

            <label className="block text-sm font-semibold">
              Adresse
              <input name="address" required minLength={5} maxLength={160} autoComplete="street-address" className="mt-2 w-full rounded-xl border border-black/10 px-4 py-3 outline-none focus:border-[#b66f67]" />
            </label>

            <CityPostalCodePicker />

            <label className="block text-sm font-semibold">
              Catégorie principale <span className="font-normal text-black/45">(facultatif)</span>
              <select name="categoryId" defaultValue="" className="mt-2 w-full rounded-xl border border-black/10 bg-white px-4 py-3 outline-none focus:border-[#b66f67]">
                <option value="">Choisir plus tard</option>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
            </label>

            <label className="block text-sm font-semibold">
              Photos de vos réalisations
              <input
                name="photos"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                required
                className="mt-2 block w-full rounded-xl border border-black/10 px-4 py-3 text-sm file:mr-4 file:rounded-full file:border-0 file:bg-[#f4f3ef] file:px-4 file:py-2 file:text-sm file:font-bold"
              />
              <span className="mt-2 block text-xs font-normal leading-5 text-black/50">Ajoutez de 5 à 10 photos JPG, PNG ou WebP. Chaque photo doit faire 3 Mo maximum.</span>
            </label>

            <div className="flex flex-col-reverse gap-3 border-t border-black/8 pt-6 sm:flex-row sm:justify-end">
              <Link href="/dashboard/pro" className="rounded-full border border-black/15 px-6 py-3 text-center text-sm font-bold">Annuler</Link>
              <button type="submit" className="rounded-full bg-[#171717] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#b66f67]">Créer la fiche</button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}
