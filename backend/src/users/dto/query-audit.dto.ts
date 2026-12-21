import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/utils/pagination.util.js';
import { UserAuditAction } from '../../generated/prisma/client.js';

export class QueryAuditDto extends PaginationQueryDto {
  @ApiPropertyOptional({ default: 25, maximum: 100, example: 25 })
  declare limit?: number;

  @ApiPropertyOptional({ enum: UserAuditAction })
  @IsOptional()
  @IsEnum(UserAuditAction)
  action?: UserAuditAction;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;

  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  from?: string;

  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  to?: string;
}
