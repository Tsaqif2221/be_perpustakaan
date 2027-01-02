import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class CreateBookDto {
  @ApiProperty({ example: 'SN-03' })
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  kode: string;

  @ApiProperty({ example: 'Laskar Pelangi' })
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  judul: string;

  @ApiProperty({ example: 'Andrea Hirata' })
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  penulis: string;

  @ApiProperty({ example: 2024 })
  @Type(() => Number)
  @IsInt()
  @Min(1900)
  @Max(2100)
  tahun: number;

  @ApiProperty({ example: 'Sastra & Novel' })
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  kategori: string;

  @ApiProperty({ example: 'Rak A-05' })
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  rak: string;

  @ApiProperty({ example: 5 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  stok_total: number;

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  stok_tersedia?: number;

  @ApiPropertyOptional({ example: 'bg-[#135C4C]' })
  @IsOptional()
  @IsString()
  cover_color?: string;

  @ApiProperty({ example: 350 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  halaman: number;

  @ApiPropertyOptional({ example: 'Indonesia' })
  @IsOptional()
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  bahasa?: string;

  @ApiPropertyOptional({ example: 4.5 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(5)
  rating?: number;

  @ApiPropertyOptional({ example: 'Tersedia', enum: ['Tersedia', 'Habis'] })
  @IsOptional()
  @IsIn(['Tersedia', 'Habis'])
  status?: string;

  @ApiProperty({ example: 'Sinopsis lengkap mengenai buku ini.' })
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  sinopsis: string;
}
