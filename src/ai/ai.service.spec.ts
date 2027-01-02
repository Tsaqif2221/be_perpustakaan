import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { AiService } from './ai.service';

jest.mock('@google/genai', () => ({
  GoogleGenAI: jest.fn().mockImplementation(() => ({
    models: {
      generateContent: jest.fn().mockResolvedValue({
        text: 'Rekomendasi buku yang tersedia adalah "Bumi dan Bintang" di Rak A-04.',
      }),
    },
  })),
}));

describe('AiService', () => {
  let service: AiService;
  let prisma: { book: { findMany: jest.Mock } };
  let configService: { get: jest.Mock };

  beforeEach(async () => {
    prisma = {
      book: {
        findMany: jest.fn().mockResolvedValue([
          {
            judul: 'Bumi dan Bintang',
            penulis: 'Raka Pratama',
            kategori: 'Sastra & Novel',
            stok_tersedia: 3,
            rak: 'Rak A-04',
            status: 'Tersedia',
            sinopsis: 'Perjalanan Arga dan Laras.',
          },
        ]),
      },
    };

    configService = {
      get: jest.fn((key: string) => {
        if (key === 'AI_API_KEY') return 'mock-api-key';
        return '';
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AiService,
        { provide: PrismaService, useValue: prisma },
        { provide: ConfigService, useValue: configService },
      ],
    }).compile();

    service = module.get<AiService>(AiService);
  });

  it('harus mengembalikan jawaban AI jika API key tersedia', async () => {
    const result = await service.chatAboutBooks('Rekomendasikan buku dong');

    expect(result.source).toBe('ai');
    expect(result.reply).toContain('Bumi dan Bintang');
  });

  it('harus mengembalikan fallback ramah jika API key belum dikonfigurasi', async () => {
    configService.get.mockImplementation(() => '');

    const result = await service.chatAboutBooks('Ada buku apa saja?');

    expect(result.source).toBe('fallback');
    expect(result.reply).toContain('Bumi dan Bintang');
  });
});
