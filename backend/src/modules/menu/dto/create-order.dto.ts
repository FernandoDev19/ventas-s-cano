import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { OrderItemDto } from './order-item.dto.js';

export class CreateOrderDto {
  @IsOptional()
  @IsUUID()
  orderId?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => OrderItemDto)
  items: OrderItemDto[];

  @IsString()
  @Transform(({ value }) => value.trim())
  @MinLength(1)
  @MaxLength(120)
  customerName: string;

  @IsOptional()
  @IsString()
  @Transform(({ value }) => value.trim())
  @MaxLength(40)
  customerPhone?: string;

  @IsIn(['comer_aqui', 'para_llevar', 'domicilio', 'local', 'mesa'])
  deliveryType: 'comer_aqui' | 'para_llevar' | 'domicilio' | 'local' | 'mesa';

  @IsOptional()
  @IsString()
  @Transform(({ value }) => value.trim())
  @MaxLength(500)
  deliveryAddress?: string;

  @IsOptional()
  @IsString()
  @Transform(({ value }) => value.trim())
  @MaxLength(3000)
  comments?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  tableNumber?: number;

  @IsOptional()
  @IsIn(['caja', 'qr_cliente'])
  origin?: 'caja' | 'qr_cliente';
}
