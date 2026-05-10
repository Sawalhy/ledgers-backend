import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CompaniesService } from '../companies/companies.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTransactionDto } from './dto/create-transaction.dto';

@Injectable()
export class TransactionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly companiesService: CompaniesService,
  ) {}

  async create(userId: string, companyId: string, dto: CreateTransactionDto) {
    await this.companiesService.assertMembership(userId, companyId);

    return this.prisma.transaction.create({
      data: {
        companyId,
        type: dto.type,
        amount: new Prisma.Decimal(dto.amount),
        description: dto.description ?? null,
        occurredAt: new Date(dto.occurredAt),
        createdBy: userId,
      },
    });
  }

  async list(userId: string, companyId: string) {
    await this.companiesService.assertMembership(userId, companyId);

    return this.prisma.transaction.findMany({
      where: { companyId },
      orderBy: { occurredAt: 'desc' },
    });
  }
}
