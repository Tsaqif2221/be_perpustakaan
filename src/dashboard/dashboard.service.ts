import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private prisma: PrismaService) {}

  async getStats() {
    const [
      totalBuku,
      stokAgg,
      totalUser,
      peminjamanAktif,
      menungguPersetujuan,
      terlambat,
      totalEvent,
      eventAkanDatang,
    ] = await Promise.all([
      this.prisma.book.count(),
      this.prisma.book.aggregate({ _sum: { stok_tersedia: true } }),
      this.prisma.user.count({ where: { role: 'user' } }),
      this.prisma.loan.count({
        where: {
          status: {
            in: [
              'Menunggu Persetujuan',
              'Sedang Dipinjam',
              'Terlambat',
              'Menunggu Pengembalian',
            ],
          },
        },
      }),
      this.prisma.loan.count({ where: { status: 'Menunggu Persetujuan' } }),
      this.prisma.loan.count({ where: { status: 'Terlambat' } }),
      this.prisma.event.count(),
      this.prisma.event.count({ where: { status: 'Akan Datang' } }),
    ]);

    return {
      totalBuku,
      totalStokTersedia: stokAgg._sum.stok_tersedia ?? 0,
      totalUser,
      peminjamanAktif,
      menungguPersetujuan,
      terlambat,
      totalEvent,
      eventAkanDatang,
    };
  }
}
