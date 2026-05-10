import { Injectable } from '@nestjs/common';
import { TransactionType } from '@prisma/client';
import { CompaniesService } from '../companies/companies.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly companiesService: CompaniesService,
  ) {}

  async getCompanyMetrics(userId: string, companyId: string) {
    await this.companiesService.assertMembership(userId, companyId);

    const grouped = await this.prisma.transaction.groupBy({
      by: ['type'],
      where: { companyId },
      _sum: { amount: true },
    });

    const revenueEntry = grouped.find(
      (g: (typeof grouped)[number]) => g.type === TransactionType.REVENUE,
    );
    const expenseEntry = grouped.find(
      (g: (typeof grouped)[number]) => g.type === TransactionType.EXPENSE,
    );

    return {
      totalRevenue: Number(revenueEntry?._sum.amount ?? 0),
      totalExpenses: Number(expenseEntry?._sum.amount ?? 0),
    };
  }
}
