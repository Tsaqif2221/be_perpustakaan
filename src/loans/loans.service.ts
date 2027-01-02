import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { formatBookResponse } from '../books/books.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateLoanDto } from './dto/create-loan.dto';
import { LoanQueryDto } from './dto/loan-query.dto';

const ACTIVE_LOAN_STATUSES = [
  'Menunggu Persetujuan',
  'Sedang Dipinjam',
  'Terlambat',
  'Menunggu Pengembalian',
];

@Injectable()
export class LoansService {
  constructor(private prisma: PrismaService) {}

  private attachFormattedBook<T extends { book?: any }>(loan: T): T {
    if (!loan.book) return loan;
    return {
      ...loan,
      book: formatBookResponse(loan.book),
    };
  }

  private formatTanggal(date: Date): string {
    const bulan = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'Mei',
      'Jun',
      'Jul',
      'Agt',
      'Sep',
      'Okt',
      'Nov',
      'Des',
    ];
    return `${date.getDate()} ${bulan[date.getMonth()]} ${date.getFullYear()}`;
  }

  async findAll(user: { id: string; role: string }, query: LoanQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const where: Prisma.LoanWhereInput = {};
    if (user.role !== 'admin') {
      where.user_id = user.id;
    }

    if (query.status && query.status !== 'Semua') {
      where.status = query.status;
    }

    if (query.search) {
      where.OR = [
        { id: { contains: query.search, mode: 'insensitive' } },
        { book: { judul: { contains: query.search, mode: 'insensitive' } } },
        { user: { nama: { contains: query.search, mode: 'insensitive' } } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.loan.findMany({
        where,
        include: {
          user: {
            select: { id: true, nama: true, email: true, avatarInitials: true },
          },
          book: true,
        },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.loan.count({ where }),
    ]);

    return {
      data: data.map((loan) => this.attachFormattedBook(loan)),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async create(userId: string, dto: CreateLoanDto) {
    const book = await this.prisma.book.findUnique({
      where: { id: dto.book_id },
    });

    if (!book) {
      throw new NotFoundException(`Buku dengan ID ${dto.book_id} tidak ditemukan.`);
    }

    const existingActiveLoan = await this.prisma.loan.findFirst({
      where: {
        user_id: userId,
        book_id: dto.book_id,
        status: { in: ACTIVE_LOAN_STATUSES },
      },
    });

    if (existingActiveLoan) {
      throw new ConflictException(
        `Anda sedang meminjam buku "${book.judul}". Maksimal 1 peminjaman aktif untuk judul yang sama.`,
      );
    }

    if (book.stok_tersedia <= 0) {
      throw new BadRequestException(
        'Maaf, stok buku ini sedang habis dipinjam anggota lain.',
      );
    }

    const today = new Date();
    const dueDate = new Date();
    dueDate.setDate(today.getDate() + 7);

    const loanId = `PJ-${1000 + Math.floor(Math.random() * 9000)}-${Date.now().toString().slice(-3)}`;
    const nextStok = Math.max(0, book.stok_tersedia - 1);

    const [loan] = await this.prisma.$transaction([
      this.prisma.loan.create({
        data: {
          id: loanId,
          user_id: userId,
          book_id: dto.book_id,
          tgl_pinjam: this.formatTanggal(today),
          batas_kembali: this.formatTanggal(dueDate),
          tgl_kembali: '',
          status: 'Menunggu Persetujuan',
          denda: 0,
          sudahDiperpanjang: false,
        },
        include: {
          book: true,
        },
      }),
      this.prisma.book.update({
        where: { id: book.id },
        data: {
          stok_tersedia: nextStok,
          status: nextStok <= 0 ? 'Habis' : 'Tersedia',
        },
      }),
    ]);

    return this.attachFormattedBook(loan);
  }

  async approve(loanId: string) {
    const loan = await this.prisma.loan.findUnique({ where: { id: loanId } });
    if (!loan) {
      throw new NotFoundException(`Peminjaman ${loanId} tidak ditemukan.`);
    }
    if (loan.status !== 'Menunggu Persetujuan') {
      throw new BadRequestException(
        'Hanya peminjaman berstatus "Menunggu Persetujuan" yang dapat disetujui.',
      );
    }

    return this.prisma.loan.update({
      where: { id: loanId },
      data: { status: 'Sedang Dipinjam' },
      include: { book: true },
    });
  }

  async reject(loanId: string) {
    const loan = await this.prisma.loan.findUnique({
      where: { id: loanId },
      include: { book: true },
    });
    if (!loan) {
      throw new NotFoundException(`Peminjaman ${loanId} tidak ditemukan.`);
    }

    const nextStok = Math.min(loan.book.stok_total, loan.book.stok_tersedia + 1);

    const [updatedLoan] = await this.prisma.$transaction([
      this.prisma.loan.update({
        where: { id: loanId },
        data: { status: 'Ditolak' },
      }),
      this.prisma.book.update({
        where: { id: loan.book_id },
        data: {
          stok_tersedia: nextStok,
          status: 'Tersedia',
        },
      }),
    ]);

    return updatedLoan;
  }

  async requestReturn(loanId: string, userId: string) {
    const loan = await this.prisma.loan.findUnique({ where: { id: loanId } });
    if (!loan) {
      throw new NotFoundException(`Peminjaman ${loanId} tidak ditemukan.`);
    }
    if (loan.user_id !== userId) {
      throw new ForbiddenException('Anda tidak berhak mengubah peminjaman ini.');
    }

    return this.prisma.loan.update({
      where: { id: loanId },
      data: { status: 'Menunggu Pengembalian' },
    });
  }

  async confirmReturn(loanId: string) {
    const loan = await this.prisma.loan.findUnique({
      where: { id: loanId },
      include: { book: true },
    });
    if (!loan) {
      throw new NotFoundException(`Peminjaman ${loanId} tidak ditemukan.`);
    }

    const nextStok = Math.min(loan.book.stok_total, loan.book.stok_tersedia + 1);
    const todayStr = this.formatTanggal(new Date());

    const [updatedLoan] = await this.prisma.$transaction([
      this.prisma.loan.update({
        where: { id: loanId },
        data: {
          status: 'Selesai',
          tgl_kembali: todayStr,
        },
      }),
      this.prisma.book.update({
        where: { id: loan.book_id },
        data: {
          stok_tersedia: nextStok,
          status: 'Tersedia',
        },
      }),
    ]);

    return updatedLoan;
  }

  async extend(loanId: string, userId: string) {
    const loan = await this.prisma.loan.findUnique({ where: { id: loanId } });
    if (!loan) {
      throw new NotFoundException(`Peminjaman ${loanId} tidak ditemukan.`);
    }
    if (loan.user_id !== userId) {
      throw new ForbiddenException('Anda tidak berhak memperpanjang peminjaman ini.');
    }
    if (loan.sudahDiperpanjang) {
      throw new BadRequestException('Peminjaman ini sudah pernah diperpanjang.');
    }

    const extended = new Date();
    extended.setDate(extended.getDate() + 7);

    return this.prisma.loan.update({
      where: { id: loanId },
      data: {
        batas_kembali: this.formatTanggal(extended),
        sudahDiperpanjang: true,
      },
    });
  }

  async payFine(loanId: string) {
    const loan = await this.prisma.loan.findUnique({ where: { id: loanId } });
    if (!loan) {
      throw new NotFoundException(`Peminjaman ${loanId} tidak ditemukan.`);
    }

    return this.prisma.loan.update({
      where: { id: loanId },
      data: { denda: 0 },
    });
  }
}
