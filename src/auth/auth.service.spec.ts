import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: {
    user: {
      findUnique: jest.Mock;
      create: jest.Mock;
    };
  };
  let jwtService: { signAsync: jest.Mock };

  beforeEach(async () => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        create: jest.fn(),
      },
    };
    jwtService = {
      signAsync: jest.fn().mockResolvedValue('mock_jwt_token'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: jwtService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('harus berhasil mendaftarkan user baru dan mengembalikan access_token', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({
      id: 'U-NEW',
      nama: 'Siti Aminah',
      email: 'siti@gmail.com',
      password: 'hashed_password',
      role: 'user',
      avatarInitials: 'SA',
      genres: [],
    });

    const result = await service.register({
      nama: 'Siti Aminah',
      email: 'siti@gmail.com',
      password: 'password123',
    });

    expect(result.access_token).toBe('mock_jwt_token');
    expect(result.user.email).toBe('siti@gmail.com');
    expect((result.user as any).password).toBeUndefined();
  });

  it('harus melempar ConflictException jika email sudah terdaftar', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'U1', email: 'budi@gmail.com' });

    await expect(
      service.register({
        nama: 'Budi',
        email: 'budi@gmail.com',
        password: 'password123',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('harus berhasil login jika email dan password cocok', async () => {
    const hashedPassword = await bcrypt.hash('password123', 10);
    prisma.user.findUnique.mockResolvedValue({
      id: 'U1',
      nama: 'Budi Santoso',
      email: 'budi@gmail.com',
      password: hashedPassword,
      role: 'user',
      avatarInitials: 'BS',
      genres: ['Teknologi & IT'],
    });

    const result = await service.login({
      email: 'budi@gmail.com',
      password: 'password123',
    });

    expect(result.access_token).toBe('mock_jwt_token');
    expect(result.user.id).toBe('U1');
  });

  it('harus melempar UnauthorizedException jika password salah', async () => {
    const hashedPassword = await bcrypt.hash('password123', 10);
    prisma.user.findUnique.mockResolvedValue({
      id: 'U1',
      email: 'budi@gmail.com',
      password: hashedPassword,
      role: 'user',
    });

    await expect(
      service.login({
        email: 'budi@gmail.com',
        password: 'salah_password',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
