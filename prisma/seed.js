import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding database...");

  // Clean slate (FK-safe order) so the seed is idempotent.
  await prisma.payment.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.reservation.deleteMany();
  await prisma.menuItem.deleteMany();
  await prisma.category.deleteMany();
  await prisma.restaurantTable.deleteMany();
  await prisma.user.deleteMany();

  // --- Staff users ---
  const staff = [
    { name: "Restaurant Admin", email: "admin@restaurant.es", password: "Admin@1234", role: "ADMIN" },
    { name: "Restaurant Manager", email: "manager@restaurant.es", password: "Manager@1234", role: "MANAGER" },
    { name: "Restaurant Waiter", email: "waiter@restaurant.es", password: "Waiter@1234", role: "WAITER" },
    { name: "Restaurant Cashier", email: "cashier@restaurant.es", password: "Cashier@1234", role: "CASHIER" },
    { name: "Restaurant Kitchen", email: "kitchen@restaurant.es", password: "Kitchen@1234", role: "KITCHEN" },
  ];

  for (const u of staff) {
    await prisma.user.create({
      data: { ...u, password: await bcrypt.hash(u.password, 10) },
    });
  }

  // A demo customer for testing the delivery flow.
  await prisma.user.create({
    data: {
      name: "Demo Customer",
      email: "customer@restaurant.es",
      password: await bcrypt.hash("Customer@1234", 10),
      phone: "0600000000",
      role: "CUSTOMER",
    },
  });

  // --- Categories ---
  const starters = await prisma.category.create({
    data: { name: "Starters", description: "Appetizers and small plates" },
  });
  const mains = await prisma.category.create({
    data: { name: "Mains", description: "Main courses" },
  });
  const drinks = await prisma.category.create({
    data: { name: "Drinks", description: "Beverages" },
  });

  // --- Menu items ---
  await prisma.menuItem.createMany({
    data: [
      { name: "Ensalada Mixta", description: "Mixed greens, tomato, onion, olives and tuna", price: 7.5, categoryId: starters.id },
      { name: "Gazpacho Andaluz", description: "Chilled tomato and pepper soup", price: 6.0, categoryId: starters.id },
      { name: "Croquetas de Jamón", description: "Crispy Iberian ham croquettes", price: 8.5, categoryId: starters.id },
      { name: "Paella Valenciana", description: "Saffron rice with chicken, rabbit and green beans", price: 18.0, categoryId: mains.id },
      { name: "Cordero Asado", description: "Slow-roasted lamb with rosemary", price: 22.0, categoryId: mains.id },
      { name: "Lubina a la Plancha", description: "Grilled sea bass with seasonal vegetables", price: 24.0, categoryId: mains.id },
      { name: "Sangría", description: "Red wine with fresh fruit (per jug)", price: 9.0, categoryId: drinks.id },
      { name: "Zumo de Naranja", description: "Freshly squeezed Valencia orange juice", price: 4.0, categoryId: drinks.id },
    ],
  });

  // --- Tables ---
  await prisma.restaurantTable.createMany({
    data: [
      { number: 1, capacity: 2 },
      { number: 2, capacity: 2 },
      { number: 3, capacity: 4 },
      { number: 4, capacity: 4 },
      { number: 5, capacity: 6 },
      { number: 6, capacity: 8 },
    ],
  });

  console.log("✅ Seed complete.");
  console.log("   Admin login: admin@restaurant.es / Admin@1234");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
