import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { PrismaService } from '../prisma/prisma.service';
import { UpdatePreferencesDto } from './dto/update-preferences.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { RegisterDto } from '../auth/dto/register.dto';

const USER_SELECT = {
  id: true,
  nama: true,
  email: true,
  role: true,
  avatarInitials: true,
  genres: true,
  createdAt: true,
  updatedAt: true,
};

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async findAll(query: PaginationQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const where = query.search
      ? {
          OR: [
            { nama: { contains: query.search, mode: 'insensitive' as const } },
            { email: { contains: query.search, mode: 'insensitive' as const } },
          ],
        }
      : {};

    const [data, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: USER_SELECT,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.user.count({ where }),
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

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: USER_SELECT,
    });
    if (!user) {
      throw new NotFoundException(`Pengguna dengan ID ${id} tidak ditemukan.`);
    }
    return user;
  }

  async createByAdmin(dto: RegisterDto & { role?: string }) {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existing) {
      throw new ConflictException('Email sudah terdaftar.');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);
    const parts = dto.nama.trim().split(/\s+/).filter(Boolean);
    const avatarInitials =
      parts.length === 0
        ? 'US'
        : parts.length === 1
          ? parts[0].slice(0, 2).toUpperCase()
          : (parts[0][0] + parts[1][0]).toUpperCase();

    return this.prisma.user.create({
      data: {
        nama: dto.nama,
        email: dto.email,
        password: hashedPassword,
        role: dto.role === 'admin' ? 'admin' : 'user',
        avatarInitials,
        genres: dto.genres ?? [],
      },
      select: USER_SELECT,
    });
  }

  async updatePreferences(userId: string, dto: UpdatePreferencesDto) {
    await this.findOne(userId);
    return this.prisma.user.update({
      where: { id: userId },
      data: { genres: dto.genres },
      select: USER_SELECT,
    });
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    await this.findOne(userId);
    const data: {
      nama?: string;
      avatarInitials?: string;
      password?: string;
    } = {};

    if (dto.nama && dto.nama.trim().length > 0) {
      const cleanName = dto.nama.trim();
      const parts = cleanName.split(/\s+/).filter(Boolean);
      const avatarInitials =
        parts.length === 0
          ? 'US'
          : parts.length === 1
            ? parts[0].slice(0, 2).toUpperCase()
            : (parts[0][0] + parts[1][0]).toUpperCase();
      data.nama = cleanName;
      data.avatarInitials = avatarInitials;
    }

    if (dto.password && dto.password.length > 0) {
      data.password = await bcrypt.hash(dto.password, 10);
    }

    if (Object.keys(data).length === 0) {
      return this.findOne(userId);
    }

    return this.prisma.user.update({
      where: { id: userId },
      data,
      select: USER_SELECT,
    });
  }

  async updateRole(userId: string, dto: UpdateRoleDto) {
    await this.findOne(userId);
    return this.prisma.user.update({
      where: { id: userId },
      data: { role: dto.role },
      select: USER_SELECT,
    });
  }

  async remove(userId: string) {
    await this.findOne(userId);
    await this.prisma.user.delete({ where: { id: userId } });
    return { message: 'Pengguna berhasil dihapus.' };
  }
}
