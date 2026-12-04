import { Type } from 'class-transformer';
import {
  IsIn,
  IsOptional,
  IsUUID,
  Length,
  Min,
  IsString,
  IsNumber,
} from 'class-validator';

export class CreateDeliveryDto {
  @IsOptional()
  @IsUUID()
  id?: string;

  @IsUUID()
  saleId: string;

  @IsString()
  @Length(3, 120)
  customerName: string;

  @IsOptional()
  @IsString()
  @Length(0, 40)
  customerPhone?: string;

  @IsString()
  @Length(1, 500)
  address: string;

  @IsOptional()
  @Length(0, 120)
  neighborhood?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  tip?: number;

  @IsIn(['pagado', 'contraentrega', 'fiado'])
  collectMode: 'pagado' | 'contraentrega' | 'fiado';

  @IsOptional()
  @IsString()
  @Length(0, 50)
  payMethod?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  cashGiven?: number;

  @IsOptional()
  @IsString()
  @Length(0, 1000)
  notes?: string;

  @IsOptional()
  @IsUUID()
  orderId?: string;
}