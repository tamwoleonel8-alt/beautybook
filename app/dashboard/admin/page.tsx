import { redirect } from "next/navigation";
import { getSession } from "@/app/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AdminDashboard() {
  const user = await getSession();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/dashboard/client");
  const [users, salons, bookings] = await Promise.all([
    prisma.user.count(),
    prisma.salon.count(),
    prisma.booking.count(),
  ]);
  return (
    <main className="min-h-screen bg-[#f4f3ef] p-5 md:p-10">
      <div className="mx-auto max-w-[1380px]">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#b66f67]">Administration</p>
        <h1 className="mt-2 font-display text-5xl font-semibold">Vue d&apos;ensemble</h1>
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {[["Utilisateurs", users], ["Professionnels & salons", salons], ["Réservations", bookings]].map(([label, value]) => (
            <div key={String(label)} className="rounded-2xl bg-white p-6">
              <p className="font-display text-5xl font-bold">{value}</p>
              <p className="mt-2 text-sm text-black/55">{label}</p>
            </div>
          ))}
        </div>
        <section className="mt-8 rounded-2xl bg-white p-6">
          <h2 className="font-display text-3xl font-semibold">Gestion centrale</h2>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {["Utilisateurs", "Salons à valider", "Réservations", "Paiements"].map((item) => <button key={item} className="rounded-xl border border-black/8 p-5 text-left font-semibold hover:border-[#b66f67]">{item}</button>)}
          </div>
        </section>
      </div>
    </main>
  );
}
