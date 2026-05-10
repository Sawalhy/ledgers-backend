import { TransactionType } from '@prisma/client';
import { DashboardService } from './dashboard.service';

describe('DashboardService', () => {
  const prismaMock = {
    transaction: {
      groupBy: jest.fn(),
    },
  };
  const companiesServiceMock = {
    assertMembership: jest.fn(),
  };

  let service: DashboardService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new DashboardService(
      prismaMock as never,
      companiesServiceMock as never,
    );
  });

  it('should aggregate total revenue and expenses correctly', async () => {
    prismaMock.transaction.groupBy.mockResolvedValue([
      { type: TransactionType.REVENUE, _sum: { amount: 2500 } },
      { type: TransactionType.EXPENSE, _sum: { amount: 900 } },
    ]);

    const result = await service.getCompanyMetrics('user-1', 'company-1');

    expect(result).toEqual({ totalRevenue: 2500, totalExpenses: 900 });
    expect(companiesServiceMock.assertMembership).toHaveBeenCalledWith(
      'user-1',
      'company-1',
    );
  });
});
