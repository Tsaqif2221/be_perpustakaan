import {
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';
import * as crypto from 'crypto';
import { memoryStorage } from 'multer';
import * as path from 'path';

export const ALLOWED_BOOK_COVER_MIMES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const ALLOWED_BOOK_COVER_EXTS = [
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
] as const;

export function getMaxCoverSizeMb(): number {
  const parsed = Number(process.env.MAX_COVER_SIZE_MB);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 2;
}

export function getMaxCoverSizeBytes(): number {
  return Math.floor(getMaxCoverSizeMb() * 1024 * 1024);
}

export function createBookCoverMulterOptions(): MulterOptions {
  return {
    storage: memoryStorage(),
    limits: {
      fileSize: getMaxCoverSizeBytes(),
      files: 1,
    },
    fileFilter: (_req, file, callback) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      const isMimeValid = (
        ALLOWED_BOOK_COVER_MIMES as readonly string[]
      ).includes(file.mimetype);
      const isExtValid = (
        ALLOWED_BOOK_COVER_EXTS as readonly string[]
      ).includes(ext);

      if (!isMimeValid || !isExtValid) {
        return callback(
          new BadRequestException(
            'Format foto sampul harus berupa gambar JPEG, PNG, atau WebP.',
          ),
          false,
        );
      }
      callback(null, true);
    },
  };
}

export function hasValidImageMagicBytes(
  buffer: Buffer,
  mimetype: string,
): boolean {
  if (!buffer || buffer.length < 12) return false;

  if (mimetype === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }

  if (mimetype === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }

  if (mimetype === 'image/webp') {
    const riff = buffer.subarray(0, 4).toString('ascii') === 'RIFF';
    const webp = buffer.subarray(8, 12).toString('ascii') === 'WEBP';
    return riff && webp;
  }

  return false;
}

export interface UploadedBookCoverResult {
  key: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
}

@Injectable()
export class ObjectStorageService {
  private readonly logger = new Logger(ObjectStorageService.name);
  private readonly endpoint: string;
  private readonly region: string;
  private readonly bucket: string;
  private readonly accessKeyId: string;
  private readonly secretAccessKey: string;
  private readonly publicUrl: string;
  private readonly forcePathStyle: boolean;
  private readonly s3Client: S3Client | null;

  constructor(private readonly configService: ConfigService) {
    this.endpoint = (this.configService.get<string>('S3_ENDPOINT') || '').trim();
    this.region =
      (this.configService.get<string>('S3_REGION') || 'ap-southeast-1').trim();
    this.bucket =
      (this.configService.get<string>('S3_BUCKET') || 'uploads').trim();
    this.accessKeyId = (
      this.configService.get<string>('S3_ACCESS_KEY_ID') || ''
    ).trim();
    this.secretAccessKey = (
      this.configService.get<string>('S3_SECRET_ACCESS_KEY') || ''
    ).trim();
    this.publicUrl = (
      this.configService.get<string>('S3_PUBLIC_URL') || ''
    )
      .trim()
      .replace(/\/+$/, '');
    this.forcePathStyle =
      (
        this.configService.get<string>('S3_FORCE_PATH_STYLE') || 'true'
      ).toLowerCase() === 'true';

    if (
      this.endpoint &&
      this.accessKeyId &&
      this.secretAccessKey &&
      this.bucket
    ) {
      this.s3Client = new S3Client({
        region: this.region,
        endpoint: this.endpoint,
        forcePathStyle: this.forcePathStyle,
        credentials: {
          accessKeyId: this.accessKeyId,
          secretAccessKey: this.secretAccessKey,
        },
      });
    } else {
      this.s3Client = null;
      this.logger.warn(
        'Kredensial Neon Object Storage (S3_ENDPOINT / S3_ACCESS_KEY_ID / S3_SECRET_ACCESS_KEY) belum lengkap di .env. Endpoint upload foto tidak akan aktif hingga kredensial diisi.',
      );
    }
  }

  private ensureClient(): S3Client {
    if (!this.s3Client) {
      throw new ServiceUnavailableException(
        'Konfigurasi Neon Object Storage belum diisi di server (.env). Silakan lengkapi S3_ENDPOINT, S3_ACCESS_KEY_ID, dan S3_SECRET_ACCESS_KEY.',
      );
    }
    return this.s3Client;
  }

  validateCoverFile(file: Express.Multer.File): string {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new BadRequestException('File foto sampul tidak valid atau kosong.');
    }

    const ext = path.extname(file.originalname || '').toLowerCase();
    if (
      !(ALLOWED_BOOK_COVER_MIMES as readonly string[]).includes(file.mimetype) ||
      !(ALLOWED_BOOK_COVER_EXTS as readonly string[]).includes(ext)
    ) {
      throw new BadRequestException(
        'Format foto sampul harus berupa gambar JPEG, PNG, atau WebP.',
      );
    }

    const maxBytes = getMaxCoverSizeBytes();
    if (file.size > maxBytes || file.buffer.length > maxBytes) {
      throw new BadRequestException(
        `Ukuran file foto maksimal ${getMaxCoverSizeMb()} MB.`,
      );
    }

    if (!hasValidImageMagicBytes(file.buffer, file.mimetype)) {
      throw new BadRequestException(
        'Isi file gambar tidak valid atau rusak. Gunakan file JPEG, PNG, atau WebP asli.',
      );
    }

    return ext.replace(/[^.a-z0-9]/gi, '') || '.jpg';
  }

  buildPublicUrl(key: string): string {
    if (this.publicUrl) {
      return `${this.publicUrl}/${key}`;
    }

    const cleanEndpoint = this.endpoint.replace(/\/+$/, '');
    if (this.forcePathStyle) {
      return `${cleanEndpoint}/${this.bucket}/${key}`;
    }

    const url = new URL(cleanEndpoint);
    return `${url.protocol}//${this.bucket}.${url.host}/${key}`;
  }

  async uploadBookCover(
    file: Express.Multer.File,
  ): Promise<UploadedBookCoverResult> {
    const safeExt = this.validateCoverFile(file);
    const client = this.ensureClient();

    const randomHex = crypto.randomBytes(4).toString('hex');
    const key = `books/book-${Date.now()}-${randomHex}${safeExt}`;

    await client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: file.buffer,
        ContentType: file.mimetype,
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );

    return {
      key,
      url: this.buildPublicUrl(key),
      mimeType: file.mimetype,
      sizeBytes: file.buffer.length,
    };
  }

  async deleteObject(key?: string | null): Promise<void> {
    if (!key) return;
    const trimmed = key.trim();
    if (!trimmed) return;
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return;
    }

    if (!this.s3Client) {
      this.logger.warn(
        `Lewati penghapusan object "${trimmed}" karena S3 client belum terkonfigurasi.`,
      );
      return;
    }

    try {
      await this.s3Client.send(
        new DeleteObjectCommand({
          Bucket: this.bucket,
          Key: trimmed,
        }),
      );
    } catch (err) {
      this.logger.warn(
        `Gagal menghapus object "${trimmed}" dari Neon Object Storage: ${(err as Error).message}`,
      );
    }
  }
}
