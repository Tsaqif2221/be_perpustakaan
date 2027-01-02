import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString } from 'class-validator';

export class UpdateRoleDto {
  @ApiProperty({ example: 'admin', enum: ['user', 'admin'] })
  @IsString()
  @IsIn(['user', 'admin'], { message: 'Role harus "user" atau "admin"' })
  role: string;
}
