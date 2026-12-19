import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/utils/pagination.util.js';

export class AiScopeDto {
  @ApiPropertyOptional({
    description: 'Giới hạn tra cứu trong khóa học đã ghi danh.',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  courseId?: string;

  @ApiPropertyOptional({
    description: 'Chỉ tra cứu bài học này sau khi kiểm tra quyền mở khóa.',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  lessonId?: string;
}

export class AskAiDto extends AiScopeDto {
  @ApiProperty({
    example:
      'Giải thích cơ chế Dependency Injection và IoC Container trong Spring Boot?',
    description: 'Câu hỏi học tập gửi tới AI Tutor (từ 2 đến 2000 ký tự)',
  })
  @IsString()
  @IsNotEmpty({ message: 'Câu hỏi (question) không được để trống.' })
  @MinLength(2, { message: 'Câu hỏi phải có ít nhất 2 ký tự.' })
  @MaxLength(2000, { message: 'Câu hỏi không được vượt quá 2000 ký tự.' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  question: string;

  @ApiPropertyOptional({
    example: 'session-uuid-123',
    description:
      'ID phiên trò chuyện hiện có (nếu bỏ trống sẽ tự động tạo phiên mới)',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  sessionId?: string;
}

export class QueryAiSessionsDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Lọc lịch sử phiên hội thoại theo ID khóa học',
  })
  @IsOptional()
  @IsString()
  courseId?: string;
}

export class RebuildAiIndexDto {
  @ApiPropertyOptional({
    description:
      'Chỉ lập chỉ mục lại các bài học thuộc khóa học này (nếu bỏ trống sẽ quét toàn bộ hệ thống)',
  })
  @IsOptional()
  @IsString()
  courseId?: string;

  @ApiPropertyOptional({
    default: false,
    description:
      'Bắt buộc nhúng lại vector kể cả khi nội dung bài học không thay đổi (force = true)',
  })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  force?: boolean;
}
