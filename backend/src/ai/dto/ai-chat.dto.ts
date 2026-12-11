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

export class AskAiDto {
  @ApiProperty({
    example: 'Giải thích cơ chế Dependency Injection và IoC Container trong Spring Boot?',
    description: 'Câu hỏi học tập gửi tới AI Tutor (từ 2 đến 2000 ký tự)',
  })
  @IsString()
  @IsNotEmpty({ message: 'Câu hỏi (question) không được để trống.' })
  @MinLength(2, { message: 'Câu hỏi phải có ít nhất 2 ký tự.' })
  @MaxLength(2000, { message: 'Câu hỏi không được vượt quá 2000 ký tự.' })
  question: string;

  @ApiPropertyOptional({
    example: 'session-uuid-123',
    description: 'ID phiên trò chuyện hiện có (nếu bỏ trống sẽ tự động tạo phiên mới)',
  })
  @IsOptional()
  @IsString()
  sessionId?: string;

  @ApiPropertyOptional({
    example: 'course-uuid-1',
    description: 'ID khóa học đang mở (giới hạn hoặc ưu tiên tìm học liệu trong khóa học này)',
  })
  @IsOptional()
  @IsString()
  courseId?: string;

  @ApiPropertyOptional({
    example: 'lesson-uuid-1',
    description: 'ID bài học đang mở trên màn hình (ưu tiên ngữ cảnh bài học hiện tại & kiểm tra mở khóa BR-02)',
  })
  @IsOptional()
  @IsString()
  lessonId?: string;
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
    description: 'Chỉ lập chỉ mục lại các bài học thuộc khóa học này (nếu bỏ trống sẽ quét toàn bộ hệ thống)',
  })
  @IsOptional()
  @IsString()
  courseId?: string;

  @ApiPropertyOptional({
    default: false,
    description: 'Bắt buộc nhúng lại vector kể cả khi nội dung bài học không thay đổi (force = true)',
  })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  force?: boolean;
}
