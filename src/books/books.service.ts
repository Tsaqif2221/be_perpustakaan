import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Book, Prisma } from '@prisma/client';
import { ObjectStorageService } from '../common/storage/object-storage.service';
import { PrismaService } from '../prisma/prisma.service';
import { BookQueryDto } from './dto/book-query.dto';
import { CreateBookDto } from './dto/create-book.dto';
import { UpdateBookDto } from './dto/update-book.dto';

export function formatBookResponse<T extends Book>(book: T) {
  return {
    ...book,
    cover_key: book.cover_key ?? null,
    cover_url: book.cover_url ?? null,
    cover_mime_type: book.cover_mime_type ?? null,
    cover_size_bytes: book.cover_size_bytes ?? null,
    rating: Math.round((book.rating ?? 0) * 10) / 10,
    review_count: book.review_count ?? 0,
  };
}

@Injectable()
export class BooksService {
  constructor(
    private prisma: PrismaService,
    private objectStorage: ObjectStorageService,
  ) {}

  async findAll(query: BookQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const where: Prisma.BookWhereInput = {};

    if (query.kategori && query.kategori !== 'Semua Kategori') {
      where.kategori = query.kategori;
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.search) {
      where.OR = [
        { judul: { contains: query.search, mode: 'insensitive' } },
        { penulis: { contains: query.search, mode: 'insensitive' } },
        { kode: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const [books, total] = await Promise.all([
      this.prisma.book.findMany({
        where,
        skip,
        take: limit,
        orderBy: { id: 'asc' },
      }),
      this.prisma.book.count({ where }),
    ]);

    return {
      data: books.map((b) => formatBookResponse(b)),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async findOne(id: number) {
    const book = await this.prisma.book.findUnique({
      where: { id },
      include: {
        reviews: {
          include: {
            user: {
              select: { id: true, nama: true, avatarInitials: true },
            },
          },
          orderBy: { id: 'desc' },
        },
      },
    });

    if (!book) {
      throw new NotFoundException(`Buku dengan ID ${id} tidak ditemukan.`);
    }

    return formatBookResponse(book);
  }

  async create(dto: CreateBookDto, file?: Express.Multer.File) {
    const existing = await this.prisma.book.findUnique({
      where: { kode: dto.kode },
    });
    if (existing) {
      throw new ConflictException(`Kode buku "${dto.kode}" sudah digunakan.`);
    }

    const uploaded = file
      ? await this.objectStorage.uploadBookCover(file)
      : null;

    const stokTersedia = dto.stok_tersedia ?? dto.stok_total;
    const status = dto.status ?? (stokTersedia > 0 ? 'Tersedia' : 'Habis');

    try {
      const created = await this.prisma.book.create({
        data: {
          kode: dto.kode,
          judul: dto.judul,
          penulis: dto.penulis,
          tahun: dto.tahun,
          kategori: dto.kategori,
          rak: dto.rak,
          stok_total: dto.stok_total,
          stok_tersedia: stokTersedia,
          cover_color: dto.cover_color ?? 'bg-[#135C4C]',
          cover_key: uploaded?.key ?? null,
          cover_url: uploaded?.url ?? null,
          cover_mime_type: uploaded?.mimeType ?? null,
          cover_size_bytes: uploaded?.sizeBytes ?? null,
          halaman: dto.halaman,
          bahasa: dto.bahasa ?? 'Indonesia',
          rating: dto.rating ?? 0,
          review_count: 0,
          status,
          sinopsis: dto.sinopsis,
        },
      });
      return formatBookResponse(created);
    } catch (error) {
      if (uploaded?.key) {
        await this.objectStorage.deleteObject(uploaded.key);
      }
      throw error;
    }
  }

  async update(id: number, dto: UpdateBookDto, file?: Express.Multer.File) {
    const existing = await this.prisma.book.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Buku dengan ID ${id} tidak ditemukan.`);
    }

    if (dto.kode && dto.kode !== existing.kode) {
      const duplicateKode = await this.prisma.book.findUnique({
        where: { kode: dto.kode },
      });
      if (duplicateKode) {
        throw new ConflictException(`Kode buku "${dto.kode}" sudah digunakan.`);
      }
    }

    const uploaded = file
      ? await this.objectStorage.uploadBookCover(file)
      : null;

    const { remove_cover, ...bookFields } = dto;
    const nextStokTersedia = dto.stok_tersedia ?? existing.stok_tersedia;
    const nextStatus =
      dto.status ?? (nextStokTersedia > 0 ? 'Tersedia' : 'Habis');

    let coverData: {
      cover_key?: string | null;
      cover_url?: string | null;
      cover_mime_type?: string | null;
      cover_size_bytes?: number | null;
    } = {};

    if (uploaded) {
      coverData = {
        cover_key: uploaded.key,
        cover_url: uploaded.url,
        cover_mime_type: uploaded.mimeType,
        cover_size_bytes: uploaded.sizeBytes,
      };
    } else if (remove_cover === true) {
      coverData = {
        cover_key: null,
        cover_url: null,
        cover_mime_type: null,
        cover_size_bytes: null,
      };
    }

    try {
      const updated = await this.prisma.book.update({
        where: { id },
        data: {
          ...bookFields,
          ...coverData,
          status: nextStatus,
        },
      });

      if (
        existing.cover_key &&
        (uploaded || remove_cover === true) &&
        existing.cover_key !== uploaded?.key
      ) {
        await this.objectStorage.deleteObject(existing.cover_key);
      }

      return formatBookResponse(updated);
    } catch (error) {
      if (uploaded?.key) {
        await this.objectStorage.deleteObject(uploaded.key);
      }
      throw error;
    }
  }

  async uploadCover(id: number, file?: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('File foto sampul wajib diunggah.');
    }

    const existing = await this.prisma.book.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Buku dengan ID ${id} tidak ditemukan.`);
    }

    const uploaded = await this.objectStorage.uploadBookCover(file);

    try {
      const updated = await this.prisma.book.update({
        where: { id },
        data: {
          cover_key: uploaded.key,
          cover_url: uploaded.url,
          cover_mime_type: uploaded.mimeType,
          cover_size_bytes: uploaded.sizeBytes,
        },
      });

      if (existing.cover_key && existing.cover_key !== uploaded.key) {
        await this.objectStorage.deleteObject(existing.cover_key);
      }

      return formatBookResponse(updated);
    } catch (error) {
      await this.objectStorage.deleteObject(uploaded.key);
      throw error;
    }
  }

  async removeCover(id: number) {
    const existing = await this.prisma.book.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Buku dengan ID ${id} tidak ditemukan.`);
    }

    const updated = await this.prisma.book.update({
      where: { id },
      data: {
        cover_key: null,
        cover_url: null,
        cover_mime_type: null,
        cover_size_bytes: null,
      },
    });

    if (existing.cover_key) {
      await this.objectStorage.deleteObject(existing.cover_key);
    }

    return formatBookResponse(updated);
  }

  async remove(id: number) {
    const existing = await this.prisma.book.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Buku dengan ID ${id} tidak ditemukan.`);
    }

    const oldCoverKey = existing.cover_key;

    await this.prisma.book.delete({ where: { id } });

    if (oldCoverKey) {
      await this.objectStorage.deleteObject(oldCoverKey);
    }

    return { message: `Buku "${existing.judul}" berhasil dihapus.` };
  }
}
