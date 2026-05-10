import { ForbiddenException } from '@nestjs/common';
import { MembershipRole } from '@prisma/client';
import { CompaniesService } from './companies.service';

describe('CompaniesService', () => {
  const prismaMock = {
    company: {
      create: jest.fn(),
      findMany: jest.fn(),
    },
    membership: {
      findUnique: jest.fn(),
    },
  };

  let service: CompaniesService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new CompaniesService(prismaMock as never);
  });

  it('should create a company with the user as OWNER membership', async () => {
    prismaMock.company.create.mockResolvedValue({ id: 'c1', name: 'Acme' });

    await service.create('user-1', { name: 'Acme' });

    expect(prismaMock.company.create).toHaveBeenCalledWith({
      data: {
        name: 'Acme',
        ownerId: 'user-1',
        memberships: {
          create: {
            userId: 'user-1',
            role: MembershipRole.OWNER,
          },
        },
      },
    });
  });

  it('should list only companies the user is a member of', async () => {
    prismaMock.company.findMany.mockResolvedValue([{ id: 'c1' }]);

    const result = await service.listForUser('user-1');

    expect(result).toEqual([{ id: 'c1' }]);
    expect(prismaMock.company.findMany).toHaveBeenCalledWith({
      where: { memberships: { some: { userId: 'user-1' } } },
      orderBy: { createdAt: 'asc' },
    });
  });

  it('should not throw when membership exists', async () => {
    prismaMock.membership.findUnique.mockResolvedValue({ id: 'm1' });

    await expect(
      service.assertMembership('user-1', 'company-1'),
    ).resolves.toBeUndefined();
  });

  it('should throw ForbiddenException when membership does not exist', async () => {
    prismaMock.membership.findUnique.mockResolvedValue(null);

    await expect(
      service.assertMembership('user-1', 'company-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
