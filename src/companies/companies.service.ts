import { ForbiddenException, Injectable } from '@nestjs/common';
import { MembershipRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCompanyDto } from './dto/create-company.dto';

@Injectable()
export class CompaniesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateCompanyDto) {
    return this.prisma.company.create({
      data: {
        name: dto.name,
        ownerId: userId,
        memberships: {
          create: {
            userId,
            role: MembershipRole.OWNER,
          },
        },
      },
    });
  }

  async listForUser(userId: string) {
    return this.prisma.company.findMany({
      where: {
        memberships: {
          some: { userId },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async assertMembership(userId: string, companyId: string) {
    const membership = await this.prisma.membership.findUnique({
      where: {
        userId_companyId: {
          userId,
          companyId,
        },
      },
    });

    if (!membership) {
      throw new ForbiddenException('You are not a member of this company');
    }
  }
}
