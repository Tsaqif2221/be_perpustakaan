import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsString } from 'class-validator';

export class UpdatePreferencesDto {
  @ApiProperty({
    example: ['Sastra & Novel', 'Teknologi & IT'],
    type: [String],
  })
  @IsArray()
  @IsString({ each: true })
  genres: string[];
}
