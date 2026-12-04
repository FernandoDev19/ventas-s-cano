import { Type } from 'class-transformer';
import { IsNumber, IsOptional, Max, Min } from 'class-validator';

const MAX_STOCK = 1_000_000;
const MAX_DELTA = 1_000_000;

export class StockUpdateDto {
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(MAX_STOCK)
  stock?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-MAX_DELTA)
  @Max(MAX_DELTA)
  delta?: number;
}