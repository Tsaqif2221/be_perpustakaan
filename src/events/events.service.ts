import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEventDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';

@Injectable()
export class EventsService {
  constructor(private prisma: PrismaService) {}

  async findAll(query: PaginationQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const where: Prisma.EventWhereInput = query.search
      ? {
          OR: [
            { judul: { contains: query.search, mode: 'insensitive' } },
            { pembicara: { contains: query.search, mode: 'insensitive' } },
            { kategori: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {};

    const [data, total] = await Promise.all([
      this.prisma.event.findMany({
        where,
        skip,
        take: limit,
        orderBy: { id: 'asc' },
      }),
      this.prisma.event.count({ where }),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async findOne(id: number) {
    const event = await this.prisma.event.findUnique({ where: { id } });
    if (!event) {
      throw new NotFoundException(`Event dengan ID ${id} tidak ditemukan.`);
    }
    return event;
  }

  async create(dto: CreateEventDto) {
    const existing = await this.prisma.event.findUnique({
      where: { kode: dto.kode },
    });
    if (existing) {
      throw new ConflictException(`Kode event "${dto.kode}" sudah digunakan.`);
    }

    const deskripsiSingkat =
      dto.deskripsiSingkat ||
      (dto.deskripsi.length > 90
        ? dto.deskripsi.slice(0, 90) + '...'
        : dto.deskripsi);

    return this.prisma.event.create({
      data: {
        kode: dto.kode,
        judul: dto.judul,
        pembicara: dto.pembicara,
        tanggal: dto.tanggal,
        waktu: dto.waktu,
        lokasi: dto.lokasi,
        kategori: dto.kategori,
        kuota: dto.kuota,
        terdaftar: 0,
        peserta: [],
        status: dto.status ?? 'Akan Datang',
        deskripsi: dto.deskripsi,
        deskripsiSingkat,
        cover_color: dto.cover_color ?? 'bg-[#145347]',
      },
    });
  }

  async update(id: number, dto: UpdateEventDto) {
    await this.findOne(id);
    return this.prisma.event.update({
      where: { id },
      data: dto,
    });
  }

  async remove(id: number) {
    const event = await this.findOne(id);
    await this.prisma.event.delete({ where: { id } });
    return { message: `Event "${event.judul}" berhasil dihapus.` };
  }

  async registerParticipant(eventId: number, userId: string) {
    const event = await this.findOne(eventId);

    if (event.status === 'Selesai') {
      throw new BadRequestException('Event ini sudah selesai.');
    }

    if (event.peserta.includes(userId)) {
      throw new ConflictException('Anda sudah terdaftar pada event ini.');
    }

    if (event.peserta.length >= event.kuota) {
      throw new BadRequestException('Maaf, kuota peserta event sudah penuh.');
    }

    const updatedPeserta = [...event.peserta, userId];

    return this.prisma.event.update({
      where: { id: eventId },
      data: {
        peserta: updatedPeserta,
        terdaftar: updatedPeserta.length,
      },
    });
  }

  async cancelRegistration(eventId: number, userId: string) {
    const event = await this.findOne(eventId);

    if (!event.peserta.includes(userId)) {
      throw new BadRequestException('Anda belum terdaftar pada event ini.');
    }

    const updatedPeserta = event.peserta.filter((id) => id !== userId);

    return this.prisma.event.update({
      where: { id: eventId },
      data: {
        peserta: updatedPeserta,
        terdaftar: updatedPeserta.length,
      },
    });
  }
}
