import { IsIn } from 'class-validator';

export class SettleDeliveryDto {
  @IsIn(['efectivo', 'nequi'])
  method: 'efectivo' | 'nequi';
}