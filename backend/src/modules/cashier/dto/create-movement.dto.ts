import { Type } from 'class-transformer';
import {
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  MaxLength,
  Min,
} from 'class-validator';
import type { MovementMethod, MovementType } from '../cashier.types.js';

export class CreateMovementDto {
  @IsIn(['entry', 'exit'])
  type: MovementType;

  @IsString()
  @Length(1, 200)
  description: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0.01)
  amount: number;

  @IsOptional()
  @IsUUID()
  id?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;

  @IsOptional()
  @IsIn(['efectivo', 'nequi'])
  method?: MovementMethod;
}