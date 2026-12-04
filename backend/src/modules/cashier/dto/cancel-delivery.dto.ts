import { Length, IsString } from 'class-validator';

export class CancelDeliveryDto {
  @IsString()
  @Length(1, 500)
  reason: string;
}