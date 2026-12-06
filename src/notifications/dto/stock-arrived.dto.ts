import { IsInt, IsOptional, IsPositive } from 'class-validator';

export class StockArrivedDto {
  @IsOptional()
  @IsInt()
  @IsPositive()
  readonly copies?: number;
}