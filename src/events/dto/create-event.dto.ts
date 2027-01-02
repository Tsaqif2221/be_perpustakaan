import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Min } from 'class-validator';

export class CreateEventDto {
  @ApiProperty({ example: 'EV-2026-07' })
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  kode: string;

  @ApiProperty({ example: 'Workshop Literasi Digital' })
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  judul: string;

  @ApiProperty({ example: 'Dr. Andi Wijaya' })
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  pembicara: string;

  @ApiProperty({ example: 'Sabtu, 28 November 2026' })
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  tanggal: string;

  @ApiProperty({ example: '10.00 - 12.00 WIB' })
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  waktu: string;

  @ApiProperty({ example: 'Aula Perpustakaan Lantai 1' })
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  lokasi: string;

  @ApiProperty({ example: 'Workshop Literasi' })
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  kategori: string;

  @ApiProperty({ example: 40 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  kuota: number;

  @ApiPropertyOptional({ example: 'Akan Datang', enum: ['Akan Datang', 'Selesai'] })
  @IsOptional()
  @IsIn(['Akan Datang', 'Selesai'])
  status?: string;

  @ApiProperty({ example: 'Deskripsi lengkap mengenai acara perpustakaan.' })
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  deskripsi: string;

  @ApiPropertyOptional({ example: 'Ringkasan singkat acara.' })
  @IsOptional()
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  deskripsiSingkat?: string;

  @ApiPropertyOptional({ example: 'bg-[#145347]' })
  @IsOptional()
  @IsString()
  cover_color?: string;
}
