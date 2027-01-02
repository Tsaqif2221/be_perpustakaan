import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, MinLength } from 'class-validator';

export class UpdateProfileDto {
  @ApiPropertyOptional({ example: 'Budi Santoso Baru' })
  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'Nama minimal 2 karakter' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  nama?: string;

  @ApiPropertyOptional({ example: 'passwordbaru123', minLength: 6 })
  @IsOptional()
  @IsString()
  @MinLength(6, { message: 'Kata sandi minimal 6 karakter' })
  password?: string;
}
