import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { ObjectStorageService } from '../common/storage/object-storage.service';
import { PrismaService } from '../prisma/prisma.service';
import { BooksService } from './books.service';

const VALID_JPEG_BUFFER = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
]);

describe('BooksService (Neon Object Storage S3)', () => {
  let service: BooksService;
  let prisma: {
    book: {
      findMany: jest.Mock;
      count: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
  };
  let objectStorage: {
    uploadBookCover: jest.Mock;
    deleteObject: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      book: {
        findMany: jest.fn(),
        count: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
    };

    objectStorage = {
      uploadBookCover: jest.fn().mockResolvedValue({
        key: 'books/book-123-abc.jpg',
        url: 'https://storage.example.neon/uploads/books/book-123-abc.jpg',
        mimeType: 'image/jpeg',
        sizeBytes: VALID_JPEG_BUFFER.length,
      }),
      deleteObject: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BooksService,
        { provide: PrismaService, useValue: prisma },
        { provide: ObjectStorageService, useValue: objectStorage },
      ],
    }).compile();

    service = module.get<BooksService>(BooksService);
  });

  it('harus mengembalikan daftar buku dengan cover_key, cover_url, rating, dan review_count', async () => {
    prisma.book.findMany.mockResolvedValue([
      {
        id: 1,
        judul: 'Bumi dan Bintang',
        cover_key: 'books/book-1.jpg',
        cover_url: 'https://storage.example.neon/uploads/books/book-1.jpg',
        cover_mime_type: 'image/jpeg',
        cover_size_bytes: 2048,
        rating: 4.54,
        review_count: 3,
      },
    ]);
    prisma.book.count.mockResolvedValue(1);

    const result = await service.findAll({ page: 1, limit: 6 });

    expect(result.data).toHaveLength(1);
    expect(result.data[0].cover_key).toBe('books/book-1.jpg');
    expect(result.data[0].cover_url).toBe(
      'https://storage.example.neon/uploads/books/book-1.jpg',
    );
    expect(result.data[0].rating).toBe(4.5);
    expect(result.data[0].review_count).toBe(3);
  });

  it('harus melempar NotFoundException jika buku tidak ditemukan', async () => {
    prisma.book.findUnique.mockResolvedValue(null);

    await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
  });

  it('harus melempar ConflictException jika kode buku duplikat saat create', async () => {
    prisma.book.findUnique.mockResolvedValue({ id: 1, kode: 'SN-01' });

    await expect(
      service.create({
        kode: 'SN-01',
        judul: 'Buku Baru',
        penulis: 'Penulis',
        tahun: 2025,
        kategori: 'Sains',
        rak: 'Rak D-01',
        stok_total: 3,
        halaman: 200,
        sinopsis: 'Sinopsis singkat.',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('harus rollback menghapus object S3 jika create buku gagal setelah upload berhasil', async () => {
    prisma.book.findUnique.mockResolvedValue(null);
    prisma.book.create.mockRejectedValue(new Error('DB failure'));

    const validFile = {
      originalname: 'cover.jpg',
      mimetype: 'image/jpeg',
      size: VALID_JPEG_BUFFER.length,
      buffer: VALID_JPEG_BUFFER,
    } as Express.Multer.File;

    await expect(
      service.create(
        {
          kode: 'SN-09',
          judul: 'Buku Baru',
          penulis: 'Penulis',
          tahun: 2025,
          kategori: 'Sains',
          rak: 'Rak D-01',
          stok_total: 3,
          halaman: 200,
          sinopsis: 'Sinopsis singkat.',
        },
        validFile,
      ),
    ).rejects.toThrow('DB failure');

    expect(objectStorage.uploadBookCover).toHaveBeenCalledWith(validFile);
    expect(objectStorage.deleteObject).toHaveBeenCalledWith(
      'books/book-123-abc.jpg',
    );
  });

  it('harus mengganti foto sampul dan menghapus cover_key lama dari S3 setelah update DB sukses', async () => {
    prisma.book.findUnique.mockResolvedValue({
      id: 1,
      kode: 'SN-01',
      stok_tersedia: 3,
      cover_key: 'books/old-cover.jpg',
    });
    prisma.book.update.mockResolvedValue({
      id: 1,
      kode: 'SN-01',
      stok_tersedia: 3,
      cover_key: 'books/book-123-abc.jpg',
      cover_url: 'https://storage.example.neon/uploads/books/book-123-abc.jpg',
      rating: 4.0,
      review_count: 1,
    });

    const validFile = {
      originalname: 'new.jpg',
      mimetype: 'image/jpeg',
      size: VALID_JPEG_BUFFER.length,
      buffer: VALID_JPEG_BUFFER,
    } as Express.Multer.File;

    const updated = await service.update(1, {}, validFile);

    expect(updated.cover_key).toBe('books/book-123-abc.jpg');
    expect(objectStorage.deleteObject).toHaveBeenCalledWith(
      'books/old-cover.jpg',
    );
  });

  it('harus mengosongkan metadata cover dan menghapus object S3 saat remove_cover=true', async () => {
    prisma.book.findUnique.mockResolvedValue({
      id: 1,
      kode: 'SN-01',
      stok_tersedia: 3,
      cover_key: 'books/old-cover.jpg',
    });
    prisma.book.update.mockResolvedValue({
      id: 1,
      kode: 'SN-01',
      stok_tersedia: 3,
      cover_key: null,
      cover_url: null,
      rating: 4.0,
      review_count: 1,
    });

    const updated = await service.update(1, { remove_cover: true });

    expect(updated.cover_key).toBeNull();
    expect(updated.cover_url).toBeNull();
    expect(objectStorage.deleteObject).toHaveBeenCalledWith(
      'books/old-cover.jpg',
    );
  });

  it('harus menghapus object S3 setelah delete buku di database berhasil', async () => {
    prisma.book.findUnique.mockResolvedValue({
      id: 1,
      judul: 'Bumi dan Bintang',
      cover_key: 'books/cover-to-delete.png',
    });
    prisma.book.delete.mockResolvedValue({ id: 1 });

    await service.remove(1);

    expect(objectStorage.deleteObject).toHaveBeenCalledWith(
      'books/cover-to-delete.png',
    );
  });

  it('ObjectStorageService.validateCoverFile harus menolak file palsu dan file > 2 MB', () => {
    const configService = {
      get: jest.fn((key: string) => {
        if (key === 'S3_REGION') return 'ap-southeast-1';
        if (key === 'S3_BUCKET') return 'uploads';
        return '';
      }),
    } as unknown as ConfigService;

    const storage = new ObjectStorageService(configService);

    const fakeFile = {
      originalname: 'fake.jpg',
      mimetype: 'image/jpeg',
      size: 20,
      buffer: Buffer.from('not-a-real-jpeg-image'),
    } as Express.Multer.File;

    expect(() => storage.validateCoverFile(fakeFile)).toThrow(
      BadRequestException,
    );

    const oversizedFile = {
      originalname: 'big.jpg',
      mimetype: 'image/jpeg',
      size: 3 * 1024 * 1024,
      buffer: VALID_JPEG_BUFFER,
    } as Express.Multer.File;

    expect(() => storage.validateCoverFile(oversizedFile)).toThrow(
      BadRequestException,
    );
  });
});
