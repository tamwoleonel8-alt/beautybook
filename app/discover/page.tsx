import Link from "next/link";
import Image from "next/image";
import Header from "../components/Header";
import { prisma } from "@/lib/prisma";
import { MapPin, Search, SlidersHorizontal, Star } from "lucide-react";
import SalonMap from "./SalonMap";
import { getFrenchTerritory } from "@/lib/french-territories";

type Props = { searchParams: Promise<{ city?: string; q?: string; categories?: string }> };

export const dynamic = "force-dynamic";

export default async function Discover({ searchParams }: Props) {
  const params = await searchParams;
  const selectedCategories = params.categories
    ?.split("|")
    .map((category) => category.trim())
    .filter(Boolean) ?? [];
  const matchingSalons = await prisma.salon.findMany({
    where: {
      verified: true,
      active: true,
      AND: [
        params.city ? { OR: [{ city: { contains: params.city } }, { postalCode: { contains: params.city } }] } : {},
        params.q ? { OR: [{ name: { contains: params.q } }, { description: { contains: params.q } }, { services: { some: { active: true, name: { contains: params.q } } } }] } : {},
        selectedCategories.length > 0 ? {
          OR: [
            { categories: { some: { category: { name: { in: selectedCategories } } } } },
            { services: { some: { active: true, category: { name: { in: selectedCategories } } } } },
          ],
        } : {},
      ],
    },
    include: { services: { where: { active: true }, take: 1 } },
  });
  const salons = matchingSalons.filter((salon) => getFrenchTerritory(salon.postalCode) !== null);
  const mapSalons = salons.flatMap((salon) => {
    const territory = getFrenchTerritory(salon.postalCode);
    if (salon.latitude === null || salon.longitude === null || !territory) return [];
    return [{
      slug: salon.slug,
      name: salon.name,
      city: salon.city,
      postalCode: salon.postalCode,
      latitude: salon.latitude,
      longitude: salon.longitude,
      territory,
    }];
  });

  return (
    <main className="min-h-screen">
      <Header />
      <div className="mx-auto max-w-[1380px] px-5 pb-16 pt-28 lg:px-10">
        <div className="mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-[#b66f67]">Découvrir</p>
            <h1 className="font-display text-5xl font-semibold">Salons près de vous</h1>
          </div>
          <form className="flex gap-2">
            <label className="flex min-w-64 items-center gap-2 rounded-full border border-black/10 bg-white px-5 py-3">
              <Search size={17} />
              <input name="q" defaultValue={params.q} placeholder="Nom ou prestation" className="w-full outline-none" />
            </label>
            <button className="rounded-full bg-[#171717] px-5 text-sm font-bold text-white">Rechercher</button>
          </form>
        </div>
        <div className="grid gap-8 lg:grid-cols-[1fr_500px]">
          <div>
            <div className="mb-5 flex items-center justify-between">
              <p className="text-sm text-black/55">{salons.length} professionnel{salons.length > 1 ? "s" : ""} trouvé{salons.length > 1 ? "s" : ""}</p>
              <button className="flex items-center gap-2 rounded-full border border-black/10 px-4 py-2 text-sm"><SlidersHorizontal size={16} /> Filtres</button>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              {salons.map((salon) => (
                <Link key={salon.id} href={`/salons/${salon.slug}`} className="group overflow-hidden rounded-2xl border border-black/5 bg-white">
                  <div className="aspect-[16/10] overflow-hidden">
                    {salon.coverUrl && (
                      <Image src={salon.coverUrl} alt={salon.name} fill sizes="(max-width: 1024px) 50vw, 500px" className="object-cover transition duration-700 group-hover:scale-105" />
                    )}
                  </div>
                  <div className="p-5">
                    <div className="flex justify-between">
                      <h2 className="font-display text-2xl font-bold">{salon.name}</h2>
                      <span className="flex items-center gap-1 text-sm font-bold"><Star size={14} fill="#d9a6a0" className="text-[#d9a6a0]" /> {salon.rating}</span>
                    </div>
                    <p className="mt-2 flex items-center gap-1 text-sm text-black/55"><MapPin size={14} /> {salon.address}</p>
                    <div className="mt-5 flex items-center justify-between border-t border-black/8 pt-4">
                      <p className="text-sm">À partir de <strong>{salon.services[0]?.price ?? 35} €</strong></p>
                      <span className="text-xs font-bold uppercase tracking-wider">Réserver</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
          <SalonMap salons={mapSalons} missingLocationCount={salons.length - mapSalons.length} />
        </div>
      </div>
    </main>
  );
}
