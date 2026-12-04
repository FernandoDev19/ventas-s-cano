import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class ReconcileSaleItemDto {
  @IsEnum(['product', 'recipe'])
  type: 'product' | 'recipe';

  @IsUUID()
  id: string;

  @IsInt()
  @Min(1)
  @Max(1000)
  quantity: number;

  @IsNumber()
  @Min(0)
  price: number;
}

export class ReconcileSaleDto {
  @IsUUID()
  saleId: string;

  @IsNumber()
  @Min(0)
  total: number;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => ReconcileSaleItemDto)
  items: ReconcileSaleItemDto[];

  @IsOptional()
  @IsUUID()
  clientId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  paymentMethod?: string;
}