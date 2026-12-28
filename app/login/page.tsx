import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSessionToken, sessionCookieOptions } from "@/app/lib/session";

export const dynamic = "force-dynamic";

async function login(formData: FormData) {
  "use server";
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    redirect("/login?error=Identifiants+incorrects");
  }
  const cookieStore = await cookies();
  cookieStore.set("beautybook_session", createSessionToken(user.id), sessionCookieOptions);
  redirect(user.role === "PROFESSIONAL" ? "/dashboard/pro" : user.role === "ADMIN" ? "/dashboard/admin" : "/dashboard/client");
}

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden lg:block">
        <Image src="https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=1400&q=90" alt="" fill priority sizes="50vw" className="object-cover" />
        <div className="absolute inset-0 bg-black/20" />
      </div>
      <div className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <Link href="/" className="font-display text-3xl font-bold">Beauty<span className="text-[#b66f67]">Book</span></Link>
          <h1 className="mt-16 font-display text-5xl font-semibold">Heureux de vous revoir</h1>
          <p className="mt-3 text-black/55">Connectez-vous à votre espace BeautyBook.</p>
          {error && <p className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
          <form action={login} className="mt-8 space-y-5">
            <label className="block text-sm font-semibold">Adresse email
              <input name="email" type="email" required placeholder="vous@exemple.fr" className="mt-2 w-full rounded-xl border border-black/10 bg-white px-4 py-4 outline-none focus:border-[#b66f67]" />
            </label>
            <label className="block text-sm font-semibold">Mot de passe
              <input name="password" type="password" required placeholder="Votre mot de passe" className="mt-2 w-full rounded-xl border border-black/10 bg-white px-4 py-4 outline-none focus:border-[#b66f67]" />
            </label>
            <button className="w-full rounded-full bg-[#171717] py-4 font-bold text-white hover:bg-[#b66f67]">Se connecter</button>
          </form>
          <p className="mt-6 text-center text-sm text-black/55">Pas encore de compte ? <Link href="/register" className="font-bold text-[#171717]">Créer un compte</Link></p>
        </div>
      </div>
    </main>
  );
}
