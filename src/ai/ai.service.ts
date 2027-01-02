import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI } from '@google/genai';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
  ) {}

  async chatAboutBooks(message: string) {
    const books = await this.prisma.book.findMany({
      select: {
        judul: true,
        penulis: true,
        kategori: true,
        stok_tersedia: true,
        rak: true,
        status: true,
        sinopsis: true,
      },
      orderBy: { id: 'asc' },
    });

    const catalogContext = books
      .map(
        (b, idx) =>
          `${idx + 1}. "${b.judul}" oleh ${b.penulis} | Kategori: ${b.kategori} | Status: ${b.status} (Stok: ${b.stok_tersedia}) | Lokasi: ${b.rak} | Sinopsis: ${b.sinopsis}`,
      )
      .join('\n');

    const systemPrompt = [
      'Kamu adalah Asisten Pustakawan AI yang ramah, singkat, dan membantu.',
      'Jawab pertanyaan pengguna hanya seputar buku di katalog perpustakaan berikut dalam bahasa Indonesia yang sopan dan jelas.',
      'Jika buku yang ditanyakan tidak ada di katalog, sampaikan dengan ramah.',
      '',
      'Katalog Buku Perpustakaan:',
      catalogContext || '(Katalog buku masih kosong)',
    ].join('\n');

    const apiKey = this.configService.get<string>('AI_API_KEY')?.trim();

    if (apiKey) {
      try {
        const ai = new GoogleGenAI({ apiKey });
        const response = await ai.models.generateContent({
          model: 'gemini-3.5-flash-lite',
          contents: `${systemPrompt}\n\nPertanyaan Pengguna: ${message}`,
        });

        const reply =
          response.text?.trim() ||
          'Maaf, saya belum bisa memberikan jawaban saat ini.';
        return { reply, source: 'ai' };
      } catch (error) {
        this.logger.error('Gagal memanggil AI API:', error);
        return {
          reply:
            'Maaf, layanan AI sedang mengalami gangguan sementara. Silakan coba lagi beberapa saat lagi.',
          source: 'fallback',
        };
      }
    }

    const availableBooks = books.filter((b) => b.stok_tersedia > 0);
    const sampleTitles = availableBooks
      .slice(0, 3)
      .map((b) => `"${b.judul}" (${b.rak})`)
      .join(', ');

    return {
      reply:
        availableBooks.length > 0
          ? `Halo! API key AI belum dikonfigurasi di server, namun saat ini tersedia ${availableBooks.length} judul buku yang bisa dipinjam, antara lain: ${sampleTitles}. Silakan cek menu Katalog untuk detail lengkapnya.`
          : 'Halo! API key AI belum dikonfigurasi di server. Silakan tambahkan API key AI di file .env backend.',
      source: 'fallback',
    };
  }
}
