import Header from "../../components/Header";
import { prisma } from "@/lib/prisma";
import { Clock3, Heart, MapPin, Share2, Star } from "lucide-react";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function SalonPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const salon = await prisma.salon.findUnique({
    where: { slug },
    include: { services: true, categories: { include: { category: true } } },
  });
  if (!salon) notFound();

  return (
    <main className="pb-20">
      <Header />
      <div className="mx-auto max-w-[1380px] px-5 pt-28 lg:px-10">
        <div className="relative aspect-[16/6] min-h-[360px] overflow-hidden rounded-3xl">
          <img src={salon.coverUrl ?? ""} alt={salon.name} className="h-full w-full object-cover" />
          <div className="absolute inset-x-5 bottom-5 flex justify-end gap-2">
            <button className="rounded-full bg-white p-3 shadow"><Share2 size={18} /></button>
            <button className="rounded-full bg-white p-3 shadow"><Heart size={18} /></button>
          </div>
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
            <h2 className="mt-12 font-display text-4xl font-semibold">Les prestations</h2>
            <div className="mt-5 divide-y divide-black/8 rounded-2xl border border-black/8 bg-white px-6">
              {salon.services.map((service) => (
                <div key={service.id} className="flex items-center justify-between gap-5 py-6">
                  <div>
                    <h3 className="font-semibold">{service.name}</h3>
                    <p className="mt-1 text-sm text-black/55">{service.description}</p>
                    <p className="mt-2 flex items-center gap-1 text-xs text-black/50"><Clock3 size={13} /> {service.duration} min</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-display text-2xl font-bold">{service.price} €</p>
                    <button className="mt-2 rounded-full bg-[#171717] px-4 py-2 text-xs font-bold text-white hover:bg-[#b66f67]">Choisir</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <aside className="h-fit rounded-2xl border border-black/8 bg-white p-6 shadow-sm lg:sticky lg:top-28">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#b66f67]">Réservation</p>
            <h2 className="mt-2 font-display text-3xl font-semibold">Choisissez un créneau</h2>
            <div className="mt-5 grid grid-cols-4 gap-2">
              {["Jeu 12", "Ven 13", "Sam 14", "Dim 15"].map((day, i) => (
                <button key={day} className={`rounded-xl py-3 text-xs ${i === 0 ? "bg-[#171717] text-white" : "bg-[#f1f1f1]"}`}>{day}</button>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {["09:30", "11:00", "14:30", "16:00", "17:30", "19:00"].map((time) => (
                <button key={time} className="rounded-lg border border-black/10 py-3 text-sm hover:border-[#b66f67]">{time}</button>
              ))}
            </div>
            <button className="mt-6 w-full rounded-full bg-[#171717] py-4 text-sm font-bold text-white transition hover:bg-[#b66f67]">Continuer la réservation</button>
            <p className="mt-3 text-center text-xs text-black/45">Aucun paiement effectué à cette étape</p>
          </aside>
        </div>
      </div>
    </main>
  );
}
