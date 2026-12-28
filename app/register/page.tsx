import Link from "next/link";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";
import { createSessionToken, sessionCookieOptions } from "@/app/lib/session";

export const dynamic = "force-dynamic";

async function register(formData: FormData) {
  "use server";
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const role = formData.get("role") === "PROFESSIONAL" ? Role.PROFESSIONAL : Role.CLIENT;
  if (name.length < 2 || password.length < 8) redirect("/register?error=Informations+invalides");
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) redirect("/register?error=Cette+adresse+est+déjà+utilisée");
  const user = await prisma.user.create({ data: { name, email, passwordHash: await bcrypt.hash(password, 10), role } });
  const cookieStore = await cookies();
  cookieStore.set("beautybook_session", createSessionToken(user.id), sessionCookieOptions);
  redirect(role === Role.PROFESSIONAL ? "/dashboard/pro" : "/dashboard/client");
}

export default async function Register({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="min-h-screen bg-[#faf9f6] px-5 py-10">
      <div className="mx-auto max-w-md">
        <Link href="/" className="font-display text-3xl font-bold">Beauty<span className="text-[#b66f67]">Book</span></Link>
        <div className="mt-12 rounded-3xl bg-white p-7 shadow-sm sm:p-9">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#b66f67]">Bienvenue</p>
          <h1 className="mt-2 font-display text-4xl font-semibold">Créer votre compte</h1>
          {error && <p className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
          <form action={register} className="mt-7 space-y-5">
            <label className="block text-sm font-semibold">Je suis
              <select name="role" className="mt-2 w-full rounded-xl border border-black/10 px-4 py-4">
                <option value="CLIENT">Un client</option>
                <option value="PROFESSIONAL">Un professionnel</option>
              </select>
            </label>
            <label className="block text-sm font-semibold">Nom complet
              <input name="name" required placeholder="Votre nom" className="mt-2 w-full rounded-xl border border-black/10 px-4 py-4 outline-none focus:border-[#b66f67]" />
            </label>
            <label className="block text-sm font-semibold">Adresse email
              <input name="email" type="email" required placeholder="vous@exemple.fr" className="mt-2 w-full rounded-xl border border-black/10 px-4 py-4 outline-none focus:border-[#b66f67]" />
            </label>
            <label className="block text-sm font-semibold">Mot de passe
              <input name="password" type="password" minLength={8} required placeholder="8 caractères minimum" className="mt-2 w-full rounded-xl border border-black/10 px-4 py-4 outline-none focus:border-[#b66f67]" />
            </label>
            <button className="w-full rounded-full bg-[#171717] py-4 font-bold text-white hover:bg-[#b66f67]">Créer mon compte</button>
          </form>
        </div>
      </div>
    </main>
  );
}
