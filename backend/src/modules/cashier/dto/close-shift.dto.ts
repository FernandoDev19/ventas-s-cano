import { Type } from 'class-transformer';
import {
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

class ActualCashDto {
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  cash: number;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  nequi: number;
}

export class CloseShiftDto {
  @ValidateNested()
  @Type(() => ActualCashDto)
  actual: ActualCashDto;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}