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
  await prisma.branch.deleteMany();

  // --- Branches ---
  const manchester = await prisma.branch.create({
    data: { name: "Steakz Manchester", city: "Manchester", phone: "0161 000 0001" },
  });
  const london = await prisma.branch.create({
    data: { name: "Steakz London", city: "London", phone: "020 0000 0002" },
  });

  const hash = (pw) => bcrypt.hash(pw, 10);

  // --- Chain-level staff (no branch) ---
  await prisma.user.create({
    data: { name: "System Admin", email: "admin@restaurant.es", password: await hash("Admin@1234"), role: "ADMIN" },
  });
  await prisma.user.create({
    data: { name: "HQ Manager", email: "hq@restaurant.es", password: await hash("Hq@1234"), role: "HEADQUARTERS_MANAGER" },
  });

  // --- Per-branch staff ---
  for (const b of [manchester, london]) {
    const slug = b.city.toLowerCase();
    const staff = [
      { name: `${b.city} Manager`, email: `manager.${slug}@restaurant.es`, password: "Manager@1234", role: "BRANCH_MANAGER" },
      { name: `${b.city} Waiter`, email: `waiter.${slug}@restaurant.es`, password: "Waiter@1234", role: "WAITER" },
      { name: `${b.city} Cashier`, email: `cashier.${slug}@restaurant.es`, password: "Cashier@1234", role: "CASHIER" },
      { name: `${b.city} Kitchen`, email: `kitchen.${slug}@restaurant.es`, password: "Kitchen@1234", role: "KITCHEN" },
    ];
    for (const u of staff) {
      await prisma.user.create({
        data: { ...u, password: await hash(u.password), branchId: b.id },
      });
    }
  }

  // A demo customer (no branch — picks a branch at checkout).
  await prisma.user.create({
    data: {
      name: "Demo Customer",
      email: "customer@restaurant.es",
      password: await hash("Customer@1234"),
      phone: "0600000000",
      role: "CUSTOMER",
    },
  });

  // --- Categories (chain-wide) ---
  const starters = await prisma.category.create({ data: { name: "Starters", description: "Appetizers and small plates" } });
  const mains = await prisma.category.create({ data: { name: "Mains", description: "Main courses" } });
  const drinks = await prisma.category.create({ data: { name: "Drinks", description: "Beverages" } });

  // --- Menu items (chain-wide) ---
  const items = await prisma.$transaction([
    prisma.menuItem.create({ data: { name: "Croquetas de Jamón", description: "Crispy Iberian ham croquettes", price: 8.5, categoryId: starters.id } }),
    prisma.menuItem.create({ data: { name: "Paella Valenciana", description: "Saffron rice with chicken and beans", price: 18.0, categoryId: mains.id } }),
    prisma.menuItem.create({ data: { name: "Cordero Asado", description: "Slow-roasted lamb with rosemary", price: 22.0, categoryId: mains.id } }),
    prisma.menuItem.create({ data: { name: "Sangría", description: "Red wine with fresh fruit (per jug)", price: 9.0, categoryId: drinks.id } }),
  ]);

  // --- Tables (per branch, numbered 1..3 within each branch) ---
  for (const b of [manchester, london]) {
    await prisma.restaurantTable.createMany({
      data: [
        { number: 1, capacity: 2, branchId: b.id },
        { number: 2, capacity: 4, branchId: b.id },
        { number: 3, capacity: 6, branchId: b.id },
      ],
    });
  }

  // --- Demo completed+paid orders so HQ reports show comparison data ---
  let seq = 1;
  for (const b of [manchester, london]) {
    const table = await prisma.restaurantTable.findFirst({ where: { branchId: b.id } });
    // Manchester gets 2 orders, London gets 1 — so the comparison is non-trivial.
    const count = b.city === "Manchester" ? 2 : 1;
    for (let n = 0; n < count; n++) {
      const item = items[(n + seq) % items.length];
      const total = Number(item.price);
      const order = await prisma.order.create({
        data: {
          orderNumber: `SEED-${String(seq).padStart(4, "0")}`,
          type: "DINE_IN",
          status: "COMPLETED",
          total: total.toFixed(2),
          branchId: b.id,
          tableId: table.id,
          items: { create: [{ menuItemId: item.id, quantity: 1, unitPrice: item.price, status: "SERVED" }] },
        },
      });
      await prisma.payment.create({
        data: { orderId: order.id, amount: total.toFixed(2), method: "CARD", status: "PAID", paidAt: new Date() },
      });
      seq += 1;
    }
  }

  console.log("✅ Seed complete.");
  console.log("   Admin:  admin@restaurant.es / Admin@1234");
  console.log("   HQ:     hq@restaurant.es / Hq@1234");
  console.log("   Branch: manager.manchester@restaurant.es / Manager@1234");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
