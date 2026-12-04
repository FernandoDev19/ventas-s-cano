import { MaxLength, IsString } from 'class-validator';

export class PaySaleDto {
  @IsString()
  @MaxLength(50)
  paymentMethod: string;
}