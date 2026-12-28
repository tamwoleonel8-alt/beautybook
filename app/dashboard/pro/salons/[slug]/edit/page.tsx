import Link from "next/link";
import Image from "next/image";
import { Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { getSession } from "@/app/lib/auth";
import { prisma } from "@/lib/prisma";
import ConfirmSubmitButton from "../../../ConfirmSubmitButton";
import { deleteSalon, updateSalon } from "../../actions";

export const dynamic = "force-dynamic";

const errors: Record<string, string> = {
  invalid: "Vérifiez les informations saisies.",
  category: "La catégorie sélectionnée n’est plus disponible.",
  commune: "Vérifiez la ville et le code postal.",
  "commune-unavailable": "La vérification de la commune est indisponible. Réessayez.",
  "photos-count": "Pour remplacer la galerie, ajoutez de 5 à 10 photos.",
  "photos-size": "Chaque photo doit peser 3 Mo maximum.",
  "photos-type": "Utilisez des photos JPG, PNG ou WebP.",
  "salon-in-use": "Ce salon a des réservations associées. Il ne peut pas être supprimé afin de préserver leur historique.",
};

export default async function EditSalonPage({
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

  const [{ slug }, { error, saved }, categories] = await Promise.all([
    params,
    searchParams,
    prisma.category.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const salon = await prisma.salon.findFirst({
    where: { slug, ownerId: user.id },
    include: {
      categories: { select: { categoryId: true } },
      photos: { orderBy: { position: "asc" } },
    },
  });
  if (!salon) redirect("/dashboard/pro");

  return (
    <main className="min-h-screen bg-[#f4f3ef] px-5 py-10">
      <div className="mx-auto max-w-3xl">
        <Link href="/dashboard/pro" className="text-sm font-bold text-[#9b554f] hover:underline">← Retour à l’espace professionnel</Link>
        <section className="mt-6 rounded-3xl bg-white p-6 shadow-sm sm:p-10">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#b66f67]">Votre établissement</p>
          <h1 className="mt-2 font-display text-4xl font-semibold sm:text-5xl">Modifier {salon.name}</h1>
          <p className="mt-3 text-sm leading-6 text-black/55">
            Toute modification renvoie la fiche en vérification et la masque temporairement jusqu’à sa nouvelle validation.
          </p>
          {saved === "1" && <p role="status" className="mt-6 rounded-xl bg-green-50 px-4 py-3 text-sm font-semibold text-green-800">Les modifications ont été enregistrées. La fiche doit être validée à nouveau.</p>}
          {error && errors[error] && <p role="alert" className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{errors[error]}</p>}

          <form action={updateSalon.bind(null, salon.slug)} className="mt-8 space-y-5">
            <label className="block text-sm font-semibold">
              Nom du salon
              <input name="name" required minLength={2} maxLength={80} defaultValue={salon.name} className="mt-2 w-full rounded-xl border border-black/10 px-4 py-3 outline-none focus:border-[#b66f67]" />
            </label>

            <label className="block text-sm font-semibold">
              Présentation
              <textarea name="description" required minLength={20} maxLength={2000} rows={5} defaultValue={salon.description} className="mt-2 w-full resize-y rounded-xl border border-black/10 px-4 py-3 outline-none focus:border-[#b66f67]" />
            </label>

            <label className="block text-sm font-semibold">
              Adresse
              <input name="address" required minLength={5} maxLength={160} autoComplete="street-address" defaultValue={salon.address} className="mt-2 w-full rounded-xl border border-black/10 px-4 py-3 outline-none focus:border-[#b66f67]" />
            </label>

            <div className="grid gap-5 sm:grid-cols-2">
              <label className="block text-sm font-semibold">
                Ville
                <input name="city" required minLength={2} maxLength={100} defaultValue={salon.city} className="mt-2 w-full rounded-xl border border-black/10 px-4 py-3 outline-none focus:border-[#b66f67]" />
              </label>
              <label className="block text-sm font-semibold">
                Code postal
                <input name="postalCode" required pattern="[0-9]{5}" defaultValue={salon.postalCode} className="mt-2 w-full rounded-xl border border-black/10 px-4 py-3 outline-none focus:border-[#b66f67]" />
              </label>
            </div>

            <label className="block text-sm font-semibold">
              Catégorie principale
              <select name="categoryId" defaultValue={salon.categories[0]?.categoryId ?? ""} className="mt-2 w-full rounded-xl border border-black/10 bg-white px-4 py-3 outline-none focus:border-[#b66f67]">
                <option value="">Aucune catégorie</option>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
            </label>

            <div>
              <p className="text-sm font-semibold">Galerie actuelle</p>
              <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
                {salon.photos.map((photo) => <Image key={photo.id} src={photo.url} alt={`Photo du salon ${salon.name}`} width={200} height={200} className="aspect-square w-full rounded-xl object-cover" />)}
              </div>
              <label className="mt-5 block text-sm font-semibold">
                Remplacer la galerie <span className="font-normal text-black/45">(facultatif)</span>
                <input name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple className="mt-2 block w-full rounded-xl border border-black/10 px-4 py-3 text-sm file:mr-4 file:rounded-full file:border-0 file:bg-[#f4f3ef] file:px-4 file:py-2 file:text-sm file:font-bold" />
                <span className="mt-2 block text-xs font-normal leading-5 text-black/50">Si vous sélectionnez des fichiers, ils remplaceront toutes les photos actuelles. Ajoutez de 5 à 10 photos JPG, PNG ou WebP, 3 Mo maximum chacune.</span>
              </label>
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-black/8 pt-6 sm:flex-row sm:justify-end">
              <Link href="/dashboard/pro" className="rounded-full border border-black/15 px-6 py-3 text-center text-sm font-bold">Annuler</Link>
              <button type="submit" className="rounded-full bg-[#171717] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#b66f67]">Enregistrer les modifications</button>
            </div>
          </form>

          <section className="mt-10 border-t border-red-100 pt-6">
            <h2 className="font-display text-2xl font-semibold text-red-800">Supprimer ce salon</h2>
            <p className="mt-2 text-sm leading-6 text-black/55">La suppression est définitive et possible uniquement si aucune réservation n’est liée au salon. Elle supprime aussi les avis, favoris et photos associés.</p>
            <form action={deleteSalon.bind(null, salon.slug)} className="mt-4">
              <ConfirmSubmitButton
                confirmation={`Supprimer définitivement « ${salon.name} », ses photos, ses avis et ses favoris ? Cette action est irréversible.`}
                className="rounded-full border border-red-200 px-5 py-3 text-sm font-bold text-red-700 hover:bg-red-50"
              >
                Supprimer le salon
              </ConfirmSubmitButton>
            </form>
          </section>
        </section>
      </div>
    </main>
  );
}
