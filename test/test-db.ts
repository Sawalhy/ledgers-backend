import { PrismaClient } from '@prisma/client';
import { resetDatabase, seedBaselineData } from '../prisma/seed-utils';

const prisma = new PrismaClient();

export async function resetAndSeedTestData() {
  await resetDatabase(prisma);
  return seedBaselineData(prisma);
}

export async function closeTestDb() {
  await prisma.$disconnect();
}
