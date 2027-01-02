import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { createBookCoverMulterOptions } from '../common/storage/object-storage.service';
import { BooksService } from './books.service';
import { BookQueryDto } from './dto/book-query.dto';
import { CreateBookDto } from './dto/create-book.dto';
import { UpdateBookDto } from './dto/update-book.dto';

@ApiTags('Books')
@Controller('books')
export class BooksController {
  constructor(private readonly booksService: BooksService) {}

  @Get()
  @ApiOperation({
    summary: 'Daftar buku dengan filter kategori, pencarian, & pagination',
  })
  findAll(@Query() query: BookQueryDto) {
    return this.booksService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detail buku beserta ulasan' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.booksService.findOne(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data', 'application/json')
  @ApiOperation({
    summary:
      'Tambah buku baru beserta upload foto sampul ke Neon Object Storage (Admin)',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: [
        'kode',
        'judul',
        'penulis',
        'tahun',
        'kategori',
        'rak',
        'stok_total',
        'halaman',
        'sinopsis',
      ],
      properties: {
        kode: { type: 'string', example: 'SN-03' },
        judul: { type: 'string', example: 'Laskar Pelangi' },
        penulis: { type: 'string', example: 'Andrea Hirata' },
        tahun: { type: 'integer', example: 2024 },
        kategori: { type: 'string', example: 'Sastra & Novel' },
        rak: { type: 'string', example: 'Rak A-05' },
        stok_total: { type: 'integer', example: 5 },
        stok_tersedia: { type: 'integer', example: 5 },
        halaman: { type: 'integer', example: 350 },
        bahasa: { type: 'string', example: 'Indonesia' },
        cover_color: { type: 'string', example: 'bg-[#135C4C]' },
        sinopsis: { type: 'string', example: 'Sinopsis buku.' },
        cover: { type: 'string', format: 'binary' },
      },
    },
  })
  @UseInterceptors(FileInterceptor('cover', createBookCoverMulterOptions()))
  create(
    @Body() dto: CreateBookDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.booksService.create(dto, file);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data', 'application/json')
  @ApiOperation({
    summary:
      'Perbarui data buku, ganti foto sampul, atau hapus foto sampul (Admin)',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        judul: { type: 'string' },
        penulis: { type: 'string' },
        tahun: { type: 'integer' },
        kategori: { type: 'string' },
        rak: { type: 'string' },
        stok_total: { type: 'integer' },
        stok_tersedia: { type: 'integer' },
        halaman: { type: 'integer' },
        bahasa: { type: 'string' },
        sinopsis: { type: 'string' },
        remove_cover: { type: 'boolean', example: false },
        cover: { type: 'string', format: 'binary' },
      },
    },
  })
  @UseInterceptors(FileInterceptor('cover', createBookCoverMulterOptions()))
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateBookDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.booksService.update(id, dto, file);
  }

  @Post(':id/cover')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload atau ganti foto sampul buku saja (Admin)' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['cover'],
      properties: {
        cover: { type: 'string', format: 'binary' },
      },
    },
  })
  @UseInterceptors(FileInterceptor('cover', createBookCoverMulterOptions()))
  uploadCover(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.booksService.uploadCover(id, file);
  }

  @Delete(':id/cover')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Hapus foto sampul buku dari Neon Object Storage tanpa menghapus bukunya (Admin)',
  })
  removeCover(@Param('id', ParseIntPipe) id: number) {
    return this.booksService.removeCover(id);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Hapus buku beserta foto sampul (Admin)' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.booksService.remove(id);
  }
}
