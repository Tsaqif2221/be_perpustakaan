import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class ChatBookDto {
  @ApiProperty({
    example: 'Rekomendasikan buku teknologi yang masih tersedia',
  })
  @IsString()
  @MinLength(2, { message: 'Pertanyaan terlalu singkat' })
  @MaxLength(500, { message: 'Pertanyaan maksimal 500 karakter' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  message: string;
}
