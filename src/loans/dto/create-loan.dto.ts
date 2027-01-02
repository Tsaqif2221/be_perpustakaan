import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

export class CreateLoanDto {
  @ApiProperty({ example: 1, description: 'ID buku yang ingin dipinjam' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  book_id: number;
}
