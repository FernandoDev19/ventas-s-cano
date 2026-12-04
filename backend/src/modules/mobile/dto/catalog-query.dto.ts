import { IsOptional, IsUUID } from 'class-validator';

export class CatalogQueryDto {
  @IsOptional()
  @IsUUID()
  category_id?: string;
}