import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const categories = [
    "Coiffure femme",
    "Coiffure homme",
    "Barber",
    "Tresses africaines",
    "Locks",
    "Extensions",
    "Coloration",
    "Maquillage",
  ];
  for (const name of categories) {
    await prisma.category.upsert({ where: { name }, update: {}, create: { name } });
  }

  const passwordHash = await bcrypt.hash("Password123!", 10);
  const admin = await prisma.user.upsert({
    where: { email: "admin@beautybook.fr" },
    update: {},
    create: { name: "Admin BeautyBook", email: "admin@beautybook.fr", passwordHash, role: Role.ADMIN },
  });
  const owner = await prisma.user.upsert({
    where: { email: "pro@beautybook.fr" },
    update: {},
    create: { name: "Camille Laurent", email: "pro@beautybook.fr", passwordHash, role: Role.PROFESSIONAL },
  });

  const salonData = [
    { name: "Maison Éclat", city: "Paris", postalCode: "75011", address: "18 rue de Charonne, Paris", latitude: 48.8602, longitude: 2.3818, rating: 4.9, coverUrl: "https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=1200&q=85" },
    { name: "Atelier Noya", city: "Paris", postalCode: "75003", address: "42 rue du Temple, Paris", latitude: 48.8637, longitude: 2.3601, rating: 4.8, coverUrl: "https://images.unsplash.com/photo-1633681926022-84c23e8cb3f3?auto=format&fit=crop&w=1200&q=85" },
    { name: "Studio Miroir", city: "Boulogne-Billancourt", postalCode: "92100", address: "7 avenue Jean-Baptiste Clément", latitude: 48.835, longitude: 2.2399, rating: 4.7, coverUrl: "https://images.unsplash.com/photo-1521590832167-7bcbfaa6381f?auto=format&fit=crop&w=1200&q=85" },
  ];

  for (const [index, data] of salonData.entries()) {
    const slug = data.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replaceAll(" ", "-");
    const salon = await prisma.salon.upsert({
      where: { slug },
      update: { latitude: data.latitude, longitude: data.longitude },
      create: {
        ...data,
        slug,
        description: "Un salon chaleureux imaginé pour révéler votre style avec des prestations sur mesure.",
        verified: true,
        reviewCount: 64 + index * 18,
        ownerId: owner.id,
      },
    });
    const category = await prisma.category.findFirst();
    if (category) {
      await prisma.salonCategory.upsert({
        where: { salonId_categoryId: { salonId: salon.id, categoryId: category.id } },
        update: {},
        create: { salonId: salon.id, categoryId: category.id },
      });
    }
    await prisma.service.deleteMany({ where: { salonId: salon.id } });
    await prisma.service.createMany({
      data: [
        { name: "Coupe signature", description: "Conseil morphologique, shampooing et coiffage.", price: 48, duration: 45, salonId: salon.id, categoryId: category?.id },
        { name: "Couleur éclat", description: "Diagnostic couleur et application personnalisée.", price: 72, duration: 90, salonId: salon.id, categoryId: category?.id },
        { name: "Brushing & mise en plis", description: "Coiffage longue durée pour toutes les occasions.", price: 38, duration: 40, salonId: salon.id, categoryId: category?.id },
      ],
    });
  }

  console.log("Seeded BeautyBook", { admin: admin.email, professional: owner.email });
}

main().finally(() => prisma.$disconnect());
