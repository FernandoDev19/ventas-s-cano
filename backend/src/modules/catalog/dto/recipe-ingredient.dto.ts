import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class RecipeIngredientDto {
  @IsOptional()
  @IsUUID()
  id?: string;

  @IsUUID()
  product_id: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0.0001)
  @Max(1_000_000)
  quantity: number;
}