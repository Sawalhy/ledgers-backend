import { MembershipRole, PrismaClient, TransactionType } from '@prisma/client';
import { hash } from 'bcrypt';

export async function resetDatabase(prisma: PrismaClient) {
  await prisma.transaction.deleteMany();
  await prisma.membership.deleteMany();
  await prisma.company.deleteMany();
  await prisma.user.deleteMany();
}

export async function seedBaselineData(prisma: PrismaClient) {
  const passwordHash = await hash('Password123', 10);

  const users = await prisma.$transaction([
    prisma.user.create({ data: { email: 'user1@example.com', passwordHash } }),
    prisma.user.create({ data: { email: 'user2@example.com', passwordHash } }),
    prisma.user.create({ data: { email: 'user3@example.com', passwordHash } }),
    prisma.user.create({ data: { email: 'user4@example.com', passwordHash } }),
    prisma.user.create({ data: { email: 'user5@example.com', passwordHash } }),
  ]);

  const [user1, user2, user3, user4, user5] = users;

  const [companyA, companyB, companyC] = await prisma.$transaction([
    prisma.company.create({ data: { name: 'Company A', ownerId: user1.id } }),
    prisma.company.create({ data: { name: 'Company B', ownerId: user3.id } }),
    prisma.company.create({ data: { name: 'Company C', ownerId: user4.id } }),
  ]);

  await prisma.membership.createMany({
    data: [
      { userId: user1.id, companyId: companyA.id, role: MembershipRole.OWNER },
      { userId: user2.id, companyId: companyA.id, role: MembershipRole.MEMBER },
      { userId: user1.id, companyId: companyB.id, role: MembershipRole.MEMBER },
      { userId: user3.id, companyId: companyB.id, role: MembershipRole.OWNER },
      { userId: user3.id, companyId: companyC.id, role: MembershipRole.MEMBER },
      { userId: user4.id, companyId: companyC.id, role: MembershipRole.OWNER },
      { userId: user5.id, companyId: companyA.id, role: MembershipRole.MEMBER },
    ],
  });

  const baseDate = new Date('2026-01-01T00:00:00.000Z');
  const mkDate = (offset: number) =>
    new Date(baseDate.getTime() + offset * 24 * 60 * 60 * 1000);

  const transactions = [
    // Company A (10)
    [companyA.id, TransactionType.REVENUE, 1000, 'A rev 1', mkDate(1), user1.id],
    [companyA.id, TransactionType.REVENUE, 850, 'A rev 2', mkDate(2), user2.id],
    [companyA.id, TransactionType.REVENUE, 400, 'A rev 3', mkDate(3), user1.id],
    [companyA.id, TransactionType.REVENUE, 1200, 'A rev 4', mkDate(4), user5.id],
    [companyA.id, TransactionType.REVENUE, 700, 'A rev 5', mkDate(5), user1.id],
    [companyA.id, TransactionType.EXPENSE, 300, 'A exp 1', mkDate(6), user2.id],
    [companyA.id, TransactionType.EXPENSE, 250, 'A exp 2', mkDate(7), user1.id],
    [companyA.id, TransactionType.EXPENSE, 500, 'A exp 3', mkDate(8), user5.id],
    [companyA.id, TransactionType.EXPENSE, 275, 'A exp 4', mkDate(9), user1.id],
    [companyA.id, TransactionType.EXPENSE, 150, 'A exp 5', mkDate(10), user2.id],
    // Company B (6)
    [companyB.id, TransactionType.REVENUE, 900, 'B rev 1', mkDate(1), user3.id],
    [companyB.id, TransactionType.REVENUE, 600, 'B rev 2', mkDate(2), user1.id],
    [companyB.id, TransactionType.REVENUE, 450, 'B rev 3', mkDate(3), user3.id],
    [companyB.id, TransactionType.EXPENSE, 220, 'B exp 1', mkDate(4), user1.id],
    [companyB.id, TransactionType.EXPENSE, 340, 'B exp 2', mkDate(5), user3.id],
    [companyB.id, TransactionType.EXPENSE, 180, 'B exp 3', mkDate(6), user1.id],
    // Company C (4)
    [companyC.id, TransactionType.REVENUE, 500, 'C rev 1', mkDate(1), user4.id],
    [companyC.id, TransactionType.REVENUE, 300, 'C rev 2', mkDate(2), user3.id],
    [companyC.id, TransactionType.EXPENSE, 120, 'C exp 1', mkDate(3), user4.id],
    [companyC.id, TransactionType.EXPENSE, 80, 'C exp 2', mkDate(4), user3.id],
  ] as const;

  await prisma.transaction.createMany({
    data: transactions.map(
      ([companyId, type, amount, description, occurredAt, createdBy]) => ({
        companyId,
        type,
        amount,
        description,
        occurredAt,
        createdBy,
      }),
    ),
  });

  return {
    users: { user1, user2, user3, user4, user5 },
    companies: { companyA, companyB, companyC },
  };
}
