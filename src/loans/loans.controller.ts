import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { CreateLoanDto } from './dto/create-loan.dto';
import { LoanQueryDto } from './dto/loan-query.dto';
import { LoansService } from './loans.service';

@ApiTags('Loans')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('loans')
export class LoansController {
  constructor(private readonly loansService: LoansService) {}

  @Get()
  @ApiOperation({ summary: 'Daftar peminjaman (Admin: semua, User: milik sendiri)' })
  findAll(
    @CurrentUser() user: { id: string; role: string },
    @Query() query: LoanQueryDto,
  ) {
    return this.loansService.findAll(user, query);
  }

  @Post()
  @ApiOperation({ summary: 'Ajukan peminjaman buku baru' })
  create(@CurrentUser('id') userId: string, @Body() dto: CreateLoanDto) {
    return this.loansService.create(userId, dto);
  }

  @Patch(':id/approve')
  @Roles('admin')
  @ApiOperation({ summary: 'Setujui peminjaman buku (Admin)' })
  approve(@Param('id') id: string) {
    return this.loansService.approve(id);
  }

  @Patch(':id/reject')
  @Roles('admin')
  @ApiOperation({ summary: 'Tolak peminjaman buku & kembalikan stok (Admin)' })
  reject(@Param('id') id: string) {
    return this.loansService.reject(id);
  }

  @Patch(':id/request-return')
  @ApiOperation({ summary: 'Ajukan pengembalian buku (User)' })
  requestReturn(@Param('id') id: string, @CurrentUser('id') userId: string) {
    return this.loansService.requestReturn(id, userId);
  }

  @Patch(':id/return')
  @Roles('admin')
  @ApiOperation({ summary: 'Konfirmasi pengembalian buku & tambah stok (Admin)' })
  confirmReturn(@Param('id') id: string) {
    return this.loansService.confirmReturn(id);
  }

  @Patch(':id/extend')
  @ApiOperation({ summary: 'Perpanjang masa peminjaman 7 hari (User)' })
  extend(@Param('id') id: string, @CurrentUser('id') userId: string) {
    return this.loansService.extend(id, userId);
  }

  @Patch(':id/pay-fine')
  @Roles('admin')
  @ApiOperation({ summary: 'Lunasi denda keterlambatan (Admin)' })
  payFine(@Param('id') id: string) {
    return this.loansService.payFine(id);
  }
}
