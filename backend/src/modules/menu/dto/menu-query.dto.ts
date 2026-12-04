import { IsOptional, IsUUID } from 'class-validator';

export class MenuQueryDto {
  @IsOptional()
  @IsUUID()
  categoryId?: string;
}
