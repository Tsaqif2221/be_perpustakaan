import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  PayloadTooLargeException,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { getMaxCoverSizeMb } from '../storage/object-storage.service';

function isPrismaKnownError(error: unknown): error is { code: string } {
  if (typeof error !== 'object' || error === null) {
    return false;
  }

  const { name, code } = error as { name?: unknown; code?: unknown };
  return name === 'PrismaClientKnownRequestError' && typeof code === 'string';
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Terjadi kesalahan pada server.';
    const maxMb = getMaxCoverSizeMb();

    if (exception instanceof PayloadTooLargeException) {
      statusCode = HttpStatus.BAD_REQUEST;
      message = `Ukuran file foto maksimal ${maxMb} MB.`;
    } else if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const res = exception.getResponse();
      if (typeof res === 'string') {
        message = res;
      } else if (typeof res === 'object' && res !== null) {
        const resObj = res as Record<string, unknown>;
        message = (resObj.message as string | string[]) || exception.message;
      }
    } else if (
      typeof exception === 'object' &&
      exception !== null &&
      (exception as { name?: string }).name === 'MulterError'
    ) {
      statusCode = HttpStatus.BAD_REQUEST;
      const code = (exception as { code?: string }).code;
      if (code === 'LIMIT_FILE_SIZE') {
        message = `Ukuran file foto maksimal ${maxMb} MB.`;
      } else {
        message =
          (exception as { message?: string }).message ||
          'Gagal mengunggah file.';
      }
    } else if (isPrismaKnownError(exception)) {
      if (exception.code === 'P2002') {
        statusCode = HttpStatus.CONFLICT;
        message = 'Data sudah terdaftar (terjadi duplikasi data unik).';
      } else if (exception.code === 'P2025') {
        statusCode = HttpStatus.NOT_FOUND;
        message = 'Data yang diminta tidak ditemukan.';
      } else if (exception.code === 'P2003') {
        statusCode = HttpStatus.BAD_REQUEST;
        message = 'Referensi data relasi tidak valid.';
      } else {
        statusCode = HttpStatus.BAD_REQUEST;
        message = 'Kesalahan operasi database.';
      }
    } else if (exception instanceof Error) {
      message = exception.message || message;
    }

    response.status(statusCode).json({
      statusCode,
      message,
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }
}
