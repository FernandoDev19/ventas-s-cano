import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const MAX_MONEY = 1_000_000_000;
const MAX_STOCK = 1_000_000;

export class CreateProductDto {
  @IsOptional()
  @IsUUID()
  id?: string;

  @IsString()
  @Transform(({ value }) => value?.trim())
  @MinLength(1)
  @MaxLength(120)
  name: string;

  @IsNumber()
  @Min(0)
  @Max(MAX_MONEY)
  price: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(MAX_MONEY)
  cost?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(MAX_STOCK)
  stock?: number;

  @IsUUID()
  category_id: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  image_url?: string | null;

  @IsOptional()
  @IsBoolean()
  is_visible_menu?: boolean;

  @IsOptional()
  @IsBoolean()
  is_supply?: boolean;
}