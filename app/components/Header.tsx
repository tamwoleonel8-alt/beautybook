"use client";

import Link from "next/link";
import { Menu, X } from "lucide-react";
import { useState } from "react";

export default function Header() {
  const [open, setOpen] = useState(false);
  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-black/5 bg-[#faf9f6]/90 backdrop-blur-xl">
      <div className="mx-auto flex h-20 max-w-[1380px] items-center justify-between px-5 lg:px-10">
        <Link href="/" className="font-display text-[28px] font-bold tracking-tight">
          Beauty<span className="text-[#b66f67]">Book</span>
        </Link>
        <nav className={`${open ? "flex" : "hidden"} absolute left-0 top-20 w-full flex-col gap-6 border-b border-black/5 bg-[#faf9f6] px-6 py-6 md:static md:flex md:w-auto md:flex-row md:border-0 md:bg-transparent md:p-0`}>
          <Link href="/discover" className="text-sm font-medium hover:text-[#b66f67]">Découvrir</Link>
          <Link href="/#categories" className="text-sm font-medium hover:text-[#b66f67]">Catégories</Link>
          <Link href="/professionals" className="text-sm font-medium hover:text-[#b66f67]">Vous êtes professionnel ?</Link>
        </nav>
        <div className="hidden items-center gap-3 md:flex">
          <Link href="/login" className="rounded-full px-5 py-3 text-sm font-semibold">Se connecter</Link>
          <Link href="/register" className="rounded-full bg-[#171717] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#b66f67]">Créer un compte</Link>
        </div>
        <button aria-label="Menu" className="md:hidden" onClick={() => setOpen(!open)}>
          {open ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>
    </header>
  );
}
