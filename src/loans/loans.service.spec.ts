import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { LoansService } from './loans.service';

describe('LoansService', () => {
  let service: LoansService;
  let prisma: {
    book: { findUnique: jest.Mock; update: jest.Mock };
    loan: {
      findFirst: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      findMany: jest.Mock;
      count: jest.Mock;
    };
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      book: { findUnique: jest.fn(), update: jest.fn() },
      loan: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
      },
      $transaction: jest.fn((ops) => Promise.all(ops)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LoansService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<LoansService>(LoansService);
  });

  it('harus melempar NotFoundException jika buku tidak ada', async () => {
    prisma.book.findUnique.mockResolvedValue(null);

    await expect(service.create('U1', { book_id: 99 })).rejects.toThrow(
      NotFoundException,
    );
  });

  it('harus melempar ConflictException jika user masih meminjam buku yang sama', async () => {
    prisma.book.findUnique.mockResolvedValue({
      id: 1,
      judul: 'Bumi dan Bintang',
      stok_tersedia: 3,
    });
    prisma.loan.findFirst.mockResolvedValue({ id: 'PJ-1001' });

    await expect(service.create('U1', { book_id: 1 })).rejects.toThrow(
      ConflictException,
    );
  });

  it('harus melempar BadRequestException jika stok buku habis', async () => {
    prisma.book.findUnique.mockResolvedValue({
      id: 2,
      judul: 'Dasar Basis Data',
      stok_tersedia: 0,
    });
    prisma.loan.findFirst.mockResolvedValue(null);

    await expect(service.create('U1', { book_id: 2 })).rejects.toThrow(
      BadRequestException,
    );
  });

  it('harus berhasil membuat peminjaman baru dan mengurangi stok buku', async () => {
    prisma.book.findUnique.mockResolvedValue({
      id: 1,
      judul: 'Bumi dan Bintang',
      stok_tersedia: 2,
      stok_total: 4,
    });
    prisma.loan.findFirst.mockResolvedValue(null);
    prisma.loan.create.mockResolvedValue({
      id: 'PJ-1234',
      user_id: 'U1',
      book_id: 1,
      status: 'Menunggu Persetujuan',
    });
    prisma.book.update.mockResolvedValue({ id: 1, stok_tersedia: 1 });

    const result = await service.create('U1', { book_id: 1 });

    expect(result.status).toBe('Menunggu Persetujuan');
    expect(prisma.$transaction).toHaveBeenCalled();
  });
});
