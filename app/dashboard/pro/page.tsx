import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/app/lib/auth";
import { prisma } from "@/lib/prisma";
import { CalendarDays, Euro, Scissors, Users } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function ProDashboard() {
  const user = await getSession();
  if (!user) redirect("/login");
  if (user.role !== "PROFESSIONAL") redirect(`/dashboard/${user.role === "ADMIN" ? "admin" : "client"}`);
  const salons = await prisma.salon.findMany({ where: { ownerId: user.id }, include: { services: true, bookings: true } });
  const stats = [
    { label: "Chiffre d'affaires", value: "0 €", icon: Euro },
    { label: "Réservations", value: salons.reduce((sum, salon) => sum + salon.bookings.length, 0).toString(), icon: CalendarDays },
    { label: "Prestations", value: salons.reduce((sum, salon) => sum + salon.services.length, 0).toString(), icon: Scissors },
    { label: "Clients", value: "0", icon: Users },
  ];
  return (
    <main className="min-h-screen bg-[#171717] text-white">
      <header className="border-b border-white/10">
        <div className="mx-auto flex h-20 max-w-[1380px] items-center justify-between px-5 lg:px-10">
          <Link href="/" className="font-display text-3xl font-bold">Beauty<span className="text-[#d9a6a0]">Book</span></Link>
          <p className="text-sm font-bold">{user.name}</p>
        </div>
      </header>
      <div className="mx-auto max-w-[1380px] px-5 py-10 lg:px-10">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#d9a6a0]">Espace professionnel</p>
        <h1 className="mt-2 font-display text-5xl font-semibold">Tableau de bord</h1>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
              <stat.icon size={20} className="text-[#d9a6a0]" />
              <p className="mt-8 font-display text-4xl font-bold">{stat.value}</p>
              <p className="mt-1 text-sm text-white/55">{stat.label}</p>
            </div>
          ))}
        </div>
        <section className="mt-8 rounded-2xl bg-[#faf9f6] p-6 text-[#171717]">
          <h2 className="font-display text-3xl font-semibold">Vos établissements</h2>
          {salons.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-black/15 py-12 text-center">
              <p className="font-semibold">Créez le profil de votre salon</p>
              <button className="mt-5 rounded-full bg-[#171717] px-5 py-3 text-sm font-bold text-white">Ajouter un salon</button>
            </div>
          ) : (
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {salons.map((salon) => <div key={salon.id} className="rounded-xl border border-black/8 p-5"><p className="font-display text-2xl font-bold">{salon.name}</p><p className="mt-1 text-sm text-black/50">{salon.address}</p></div>)}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
