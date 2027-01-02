import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
} from 'class-validator';

export class CreateReviewDto {
  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsInt()
  book_id: number;

  @ApiPropertyOptional({ example: 'PJ-1005' })
  @IsOptional()
  @IsString()
  peminjaman_id?: string;

  @ApiProperty({ example: 5, minimum: 1, maximum: 5 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  rating: number;

  @ApiProperty({ example: 'Bukunya sangat bagus dan mudah dipahami.' })
  @IsString()
  @MinLength(3, { message: 'Komentar minimal 3 karakter' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  komentar: string;
}
