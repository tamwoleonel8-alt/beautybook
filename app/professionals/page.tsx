import Link from "next/link";
import Image from "next/image";
import Header from "../components/Header";
import { ArrowRight, BarChart3, CalendarCheck, CreditCard } from "lucide-react";

export default function Professionals() {
  return (
    <main>
      <Header />
      <section className="mx-auto grid min-h-[650px] max-w-[1380px] items-center gap-10 px-5 pt-20 lg:grid-cols-2 lg:px-10">
        <div>
          <p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-[#b66f67]">BeautyBook Pro</p>
          <h1 className="font-display text-6xl font-semibold leading-[0.95] sm:text-7xl">Développez votre activité, simplement.</h1>
          <p className="mt-6 max-w-lg text-lg text-black/60">Gérez vos réservations, votre clientèle et votre visibilité depuis un seul tableau de bord.</p>
          <Link href="/register" className="mt-8 inline-flex items-center gap-3 rounded-full bg-[#171717] px-7 py-4 font-bold text-white hover:bg-[#b66f67]">Créer mon profil <ArrowRight size={18} /></Link>
        </div>
        <div className="relative">
          <Image src="https://images.unsplash.com/photo-1633681926022-84c23e8cb3f3?auto=format&fit=crop&w=1000&q=90" alt="Salon professionnel" width={1000} height={1000} className="aspect-square w-full rounded-[40px] object-cover" />
        </div>
      </section>
      <section className="bg-[#171717] py-20 text-white">
        <div className="mx-auto max-w-[1380px] px-5 lg:px-10">
          <h2 className="font-display text-5xl font-semibold">Tout pour vous simplifier</h2>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {[{ icon: CalendarCheck, title: "Réservations", text: "Recevez, acceptez ou gérez les demandes en temps réel." }, { icon: CreditCard, title: "Paiements", text: "Configurez les acomptes et suivez vos encaissements." }, { icon: BarChart3, title: "Statistiques", text: "Analysez votre activité et vos performances." }].map((item) => (
              <div key={item.title} className="rounded-2xl border border-white/10 p-7">
                <item.icon size={24} className="text-[#d9a6a0]" />
                <h3 className="mt-10 font-display text-3xl font-bold">{item.title}</h3>
                <p className="mt-3 text-white/55">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
