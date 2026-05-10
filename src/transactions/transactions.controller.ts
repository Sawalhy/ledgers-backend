import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { JwtPayload } from '../auth/types/jwt-payload.type';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { TransactionsService } from './transactions.service';

@UseGuards(AuthGuard('jwt'))
@Controller('companies/:companyId/transactions')
export class TransactionsController {
  constructor(private readonly transactionsService: TransactionsService) {}

  @Post()
  create(
    @CurrentUser() user: JwtPayload,
    @Param('companyId', new ParseUUIDPipe()) companyId: string,
    @Body() dto: CreateTransactionDto,
  ) {
    return this.transactionsService.create(user.sub, companyId, dto);
  }

  @Get()
  list(
    @CurrentUser() user: JwtPayload,
    @Param('companyId', new ParseUUIDPipe()) companyId: string,
  ) {
    return this.transactionsService.list(user.sub, companyId);
  }
}
