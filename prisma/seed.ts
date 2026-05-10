import { PrismaClient } from '@prisma/client';
import { resetDatabase, seedBaselineData } from './seed-utils';

const prisma = new PrismaClient();

async function main() {
  await resetDatabase(prisma);
  await seedBaselineData(prisma);
  console.log('Seed completed successfully');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
