import Link from "next/link";
import Image from "next/image";
import Header from "./components/Header";
import { prisma } from "@/lib/prisma";
import { HOME_CATEGORY_CARDS } from "@/lib/home-categories";
import { ArrowRight, MapPin, Search, Star } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function Home() {
  const salons = await prisma.salon.findMany({
    where: { verified: true, active: true },
    take: 3,
    include: { services: { where: { active: true }, take: 1 } },
    orderBy: { rating: "desc" },
  });
  return (
    <main>
      <Header />
      <section className="relative min-h-[680px] overflow-hidden pt-20">
        <div className="absolute inset-0 z-0">
          <Image
            src="https://images.unsplash.com/photo-1562322140-8baeececf3df?auto=format&fit=crop&w=2000&q=90"
            alt=""
            fill
            priority
            sizes="100vw"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 z-[1] bg-gradient-to-r from-black/55 via-black/20 to-transparent" />
        </div>
        <div className="relative z-10 mx-auto flex min-h-[600px] max-w-[1380px] items-center px-5 lg:px-10">
          <div className="max-w-[620px] text-white">
            <p className="mb-5 text-xs font-bold uppercase tracking-[0.28em] text-[#e8ded2]">Votre beauté, votre salon</p>
            <h1 className="font-display text-6xl leading-[0.92] font-semibold sm:text-7xl lg:text-[88px]">
              Trouvez votre prochain coup de cœur.
            </h1>
            <p className="mt-7 max-w-lg text-lg text-white/85">Réservez les meilleurs professionnels de beauté près de chez vous, en quelques clics.</p>
            <form action="/discover" className="mt-9 grid max-w-[690px] gap-2 rounded-2xl bg-white p-2 shadow-2xl sm:grid-cols-[1fr_1fr_auto]">
              <label className="flex items-center gap-3 px-4 py-3 text-[#171717]">
                <MapPin size={19} className="text-[#b66f67]" />
                <input name="city" placeholder="Ville ou code postal" className="w-full outline-none" />
              </label>
              <label className="flex items-center gap-3 border-t px-4 py-3 text-[#171717] sm:border-l sm:border-t-0">
                <Search size={19} className="text-[#b66f67]" />
                <input name="q" placeholder="Prestation, salon..." className="w-full outline-none" />
              </label>
              <button className="rounded-xl bg-[#171717] px-7 py-4 font-semibold text-white transition hover:bg-[#b66f67]">Rechercher</button>
            </form>
          </div>
        </div>
      </section>

      <section id="categories" className="mx-auto max-w-[1380px] px-5 py-20 lg:px-10">
        <div className="mb-9 flex items-end justify-between">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-[#b66f67]">Explorer</p>
            <h2 className="font-display text-4xl font-semibold sm:text-5xl">Vos envies, vos services</h2>
          </div>
          <Link href="/discover" className="hidden items-center gap-2 text-sm font-bold sm:flex">Tout voir <ArrowRight size={17} /></Link>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
          {HOME_CATEGORY_CARDS.map((category) => (
            <Link
              key={category.name}
              href={`/discover?categories=${encodeURIComponent(category.categories.join("|"))}`}
              className="group relative aspect-[4/5] overflow-hidden rounded-2xl bg-[#e8ded2]"
            >
              <Image
                src={`https://images.unsplash.com/${category.image}?auto=format&fit=crop&w=700&q=85`}
                alt={"imageAlt" in category ? category.imageAlt : category.name}
                fill
                sizes="(max-width: 768px) 50vw, 25vw"
                className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 text-white">
                <p className="text-lg font-semibold">{category.name}</p>
                {"subtitle" in category && (
                  <p className="mt-1 text-xs font-medium text-white/80">{category.subtitle}</p>
                )}
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="bg-[#171717] py-20 text-white">
        <div className="mx-auto max-w-[1380px] px-5 lg:px-10">
          <div className="mb-9 flex items-end justify-between">
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-[#d9a6a0]">Sélection du moment</p>
              <h2 className="font-display text-4xl font-semibold sm:text-5xl">Les plus appréciés</h2>
            </div>
            <Link href="/discover" className="hidden items-center gap-2 text-sm font-bold sm:flex">Découvrir tous les salons <ArrowRight size={17} /></Link>
          </div>
          <div className="grid gap-5 md:grid-cols-3">
            {salons.map((salon) => (
              <Link href={`/salons/${salon.slug}`} key={salon.id} className="group overflow-hidden rounded-2xl bg-white text-[#171717]">
                <div className="aspect-[5/3] overflow-hidden">
                  {salon.coverUrl && (
                    <Image src={salon.coverUrl} alt={salon.name} fill sizes="(max-width: 768px) 100vw, 33vw" className="object-cover transition duration-700 group-hover:scale-105" />
                  )}
                </div>
                <div className="p-5">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-display text-2xl font-bold">{salon.name}</h3>
                      <p className="mt-1 flex items-center gap-1 text-sm text-black/55"><MapPin size={14} /> {salon.city}</p>
                    </div>
                    <p className="flex items-center gap-1 text-sm font-bold"><Star size={15} fill="#d9a6a0" className="text-[#d9a6a0]" /> {salon.rating}</p>
                  </div>
                  <div className="mt-5 flex items-center justify-between border-t border-black/8 pt-4">
                    <p className="text-sm text-black/55">À partir de <strong className="text-[#171717]">{salon.services[0]?.price ?? 35} €</strong></p>
                    <p className="text-xs font-bold uppercase tracking-wider">Voir le salon</p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
