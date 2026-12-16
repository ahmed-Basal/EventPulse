import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateEventDto {
  @IsString()
  organizationId!: string;

  @IsString()
  @MinLength(4)
  @MaxLength(140)
  title!: string;

  @IsString()
  @MinLength(16)
  @MaxLength(4000)
  description!: string;

  @IsString()
  @IsIn(['backend', 'frontend', 'ai', 'devops', 'security', 'design', 'mobile', 'data'])
  category!: string;

  @IsOptional()
  @IsString()
  @IsIn(['All Levels', 'Beginner', 'Intermediate', 'Advanced'])
  level?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @IsDateString()
  date!: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(80)
  city!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(160)
  venue!: string;

  @IsOptional()
  @IsBoolean()
  isOnline?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  meetingUrl?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  latitude?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  longitude?: number;

  @IsOptional()
  @IsString()
  @MaxLength(600)
  coverImage?: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(500000)
  priceCents!: number;

  @IsOptional()
  @IsString()
  @IsIn(['usd', 'eur', 'gbp'])
  currency?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5000)
  maxCapacity!: number;
}

export class UpdateEventDto {
  @IsOptional()
  @IsString()
  @MinLength(4)
  @MaxLength(140)
  title?: string;

  @IsOptional()
  @IsString()
  @MinLength(16)
  @MaxLength(4000)
  description?: string;

  @IsOptional()
  @IsString()
  @IsIn(['backend', 'frontend', 'ai', 'devops', 'security', 'design', 'mobile', 'data'])
  category?: string;

  @IsOptional()
  @IsString()
  @IsIn(['All Levels', 'Beginner', 'Intermediate', 'Advanced'])
  level?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @IsOptional()
  @IsDateString()
  date?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  venue?: string;

  @IsOptional()
  @IsBoolean()
  isOnline?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  meetingUrl?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  latitude?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  longitude?: number;

  @IsOptional()
  @IsString()
  @MaxLength(600)
  coverImage?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(500000)
  priceCents?: number;

  @IsOptional()
  @IsString()
  @IsIn(['usd', 'eur', 'gbp'])
  currency?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5000)
  maxCapacity?: number;
}

export class ListEventsQueryDto {
  @IsOptional()
  @IsString()
  q?: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsIn(['all', 'free', 'paid'])
  price?: 'all' | 'free' | 'paid';

  @IsOptional()
  @IsIn(['all', 'going', 'hosting', 'saved'])
  scope?: 'all' | 'going' | 'hosting' | 'saved';

  @IsOptional()
  @IsIn(['date', 'popular', 'price_asc', 'newest'])
  sort?: 'date' | 'popular' | 'price_asc' | 'newest';

  @IsOptional()
  @IsString()
  organizationId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  pageSize?: number;
}
