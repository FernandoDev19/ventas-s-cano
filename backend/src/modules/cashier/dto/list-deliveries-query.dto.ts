import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { type DeliveryStatus } from '../cashier.types.js';

export class ListDeliveriesQueryDto {
  @IsOptional()
  @IsIn(['pendiente', 'en_camino', 'entregado', 'cancelado'])
  status?: DeliveryStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;
}