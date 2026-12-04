import { Type } from 'class-transformer';
import {
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';

export class OpenShiftDto {
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  openingBalance: number;

  @IsOptional()
  @IsUUID()
  id?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}