import { Length, IsString } from 'class-validator';

export class DispatchDeliveryDto {
  @IsString()
  @Length(1, 120)
  courier: string;
}