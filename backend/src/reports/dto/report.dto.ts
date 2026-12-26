import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsEnum, IsIn, IsInt, Max, Min, IsOptional, IsString, MaxLength } from 'class-validator';
import type { CompetencyStatus } from '../../competency/competency.constants.js';
import { PositionLevel } from '../../generated/prisma/enums.js';

export class QueryDashboardDto {
  @ApiPropertyOptional({
    example: '2026-11-01',
    description: 'Ngày bắt đầu lọc thống kê Dashboard (YYYY-MM-DD hoặc ISO 8601)',
  })
  @IsOptional()
  @IsString()
  from?: string;

  @ApiPropertyOptional({
    example: '2026-11-30',
    description: 'Ngày kết thúc lọc thống kê Dashboard (YYYY-MM-DD hoặc ISO 8601)',
  })
  @IsOptional()
  @IsString()
  to?: string;
}

export class QueryReportsDto {
  @ApiPropertyOptional({
    example: 'Backend Development',
    description: 'Lọc theo tên phòng ban (department)',
  })
  @IsOptional()
  @IsString()
  department?: string;

  @ApiPropertyOptional({
    example: 'Backend Development',
    description: 'Alias của department (departmentId) để tương thích với CompetencyMatrixQueryDto',
  })
  @IsOptional()
  @IsString()
  departmentId?: string;

  @ApiPropertyOptional({
    example: 'path-fresher-java',
    description: 'Lọc theo ID hoặc mã code lộ trình học tập (learningPathId)',
  })
  @IsOptional()
  @IsString()
  learningPathId?: string;

  @ApiPropertyOptional({
    example: 'course-uuid-1',
    description: 'Lọc theo ID khóa học (courseId)',
  })
  @IsOptional()
  @IsString()
  courseId?: string;

  @ApiPropertyOptional({
    enum: PositionLevel,
    example: PositionLevel.FRESHER,
    description: 'Lọc theo vị trí/cấp bậc nhân sự (INTERN, FRESHER, JUNIOR, SENIOR, LEAD)',
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' && value.trim() ? value.trim().toUpperCase() : undefined,
  )
  @IsEnum(PositionLevel)
  position?: PositionLevel;
}

export class TrainingReportDto extends QueryReportsDto {
  @ApiPropertyOptional({ example: 2026, description: 'Năm báo cáo theo giờ Việt Nam' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1900)
  @Max(9999)
  year?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 4, description: 'Quý trong năm đã chọn' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(4)
  quarter?: number;
}

const competencyStatuses: CompetencyStatus[] = ['PASSED', 'GAP', 'NOT_ASSESSED'];

export class ExportCompetencyMatrixDto extends QueryReportsDto {
  @ApiPropertyOptional({ enum: competencyStatuses, description: 'Trạng thái năng lực của nhân sự' })
  @IsOptional()
  @IsIn(competencyStatuses)
  status?: CompetencyStatus;

  @ApiPropertyOptional({ description: 'Tìm theo họ tên hoặc phòng ban' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;
}
