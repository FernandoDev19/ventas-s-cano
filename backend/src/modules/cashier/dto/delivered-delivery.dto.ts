import { IsIn, IsOptional } from 'class-validator';

export class DeliveredDeliveryDto {
  @IsOptional()
  @IsIn(['efectivo', 'nequi'])
  settleMethod?: 'efectivo' | 'nequi' | null;
}