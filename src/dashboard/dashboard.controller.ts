import { Controller, Get, Param, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { JwtPayload } from '../auth/types/jwt-payload.type';
import { DashboardService } from './dashboard.service';

@UseGuards(AuthGuard('jwt'))
@Controller('companies/:companyId/dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get()
  getMetrics(
    @CurrentUser() user: JwtPayload,
    @Param('companyId', new ParseUUIDPipe()) companyId: string,
  ) {
    return this.dashboardService.getCompanyMetrics(user.sub, companyId);
  }
}
