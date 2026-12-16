import { IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { SaasPlan } from '@prisma/client';

export class CreateTicketCheckoutDto {
  @IsString()
  @IsNotEmpty()
  eventId!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  quantity?: number;

  @IsOptional()
  @IsString()
  idempotencyKey?: string;
}

export class SubscribeWorkspaceDto {
  @IsEnum(SaasPlan)
  plan!: SaasPlan;
}

export class CheckInTicketDto {
  @IsString()
  @IsNotEmpty()
  checkInCode!: string;
}
