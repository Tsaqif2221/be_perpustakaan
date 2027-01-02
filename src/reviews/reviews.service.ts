import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateReviewDto } from './dto/create-review.dto';

@Injectable()
export class ReviewsService {
  constructor(private prisma: PrismaService) {}

  async findAll(bookId?: number) {
    const where = bookId ? { book_id: bookId } : {};
    return this.prisma.review.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            nama: true,
            avatarInitials: true,
          },
        },
      },
      orderBy: { id: 'desc' },
    });
  }

  async create(userId: string, dto: CreateReviewDto) {
    const book = await this.prisma.book.findUnique({
      where: { id: dto.book_id },
    });
    if (!book) {
      throw new NotFoundException(`Buku dengan ID ${dto.book_id} tidak ditemukan.`);
    }

    const review = await this.prisma.review.create({
      data: {
        user_id: userId,
        book_id: dto.book_id,
        peminjaman_id: dto.peminjaman_id ?? null,
        rating: dto.rating,
        komentar: dto.komentar,
        tanggal: 'Baru saja',
      },
      include: {
        user: {
          select: {
            id: true,
            nama: true,
            avatarInitials: true,
          },
        },
      },
    });

    const stats = await this.prisma.review.aggregate({
      where: { book_id: dto.book_id },
      _avg: { rating: true },
      _count: { _all: true },
    });

    const reviewCount = stats._count._all;
    const avgRating =
      reviewCount > 0 && stats._avg.rating !== null
        ? Math.round(stats._avg.rating * 10) / 10
        : dto.rating;

    await this.prisma.book.update({
      where: { id: dto.book_id },
      data: {
        rating: avgRating,
        review_count: reviewCount,
      },
    });

    return review;
  }
}
