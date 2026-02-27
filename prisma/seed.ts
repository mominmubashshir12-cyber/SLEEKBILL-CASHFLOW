import { prisma } from "../lib/db";

async function main() {
  const users: any[] = [];

  for (const u of users) {
    // using cast to any to bypass potential TS errors if client is stale
    await (prisma as any).user.upsert({
      where: { username: u.username },
      update: {},
      create: u,
    });
  }

  console.log("Users seeded");
}

main()
  .catch(e => console.error(e))
  .finally(() => prisma.$disconnect());
