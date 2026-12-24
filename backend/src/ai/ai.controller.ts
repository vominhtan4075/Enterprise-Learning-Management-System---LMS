import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator.js';
import { RoleCode } from '../generated/prisma/enums.js';
import { AiService } from './ai.service.js';
import { RagIngestionService } from './rag-ingestion.service.js';
import {
  AiScopeDto,
  AskAiDto,
  QueryAiSessionsDto,
  RebuildAiIndexDto,
} from './dto/ai-chat.dto.js';

@ApiTags('AI Tutor (RAG)')
@ApiBearerAuth()
@Controller('ai')
export class AiController {
  constructor(
    private readonly aiService: AiService,
    private readonly ragIngestionService: RagIngestionService,
  ) {}

  @Get('status')
  @Roles(RoleCode.EMPLOYEE)
  @ApiOperation({
    summary:
      'Kiểm tra trạng thái AI Tutor và số đoạn học liệu học viên được phép tra cứu trong bài học hoặc khóa học đã chọn',
  })
  @ApiResponse({ status: 200, description: 'Thông tin trạng thái AI RAG' })
  getStatus(@CurrentUser() actor: AuthenticatedUser, @Query() scope: AiScopeDto) {
    return this.aiService.getStatus(actor, scope);
  }

  @Post('chat')
  @Roles(RoleCode.EMPLOYEE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Hỏi đáp học liệu với NovaTech AI Tutor (Chỉ EMPLOYEE; RAG trên pgvector + kiểm soát khóa tuần tự BR-02)',
  })
  @ApiResponse({
    status: 200,
    description:
      'Trả về câu trả lời có căn cứ kèm danh sách trích dẫn bài học (citations)',
  })
  @ApiResponse({
    status: 403,
    description: 'Chưa ghi danh vào khóa học (NOT_ENROLLED)',
  })
  @ApiResponse({
    status: 422,
    description: 'Bài học đang bị khóa theo quy tắc BR-02 (BR02_LOCK_CONSTRAINT)',
  })
  @ApiResponse({
    status: 429,
    description: 'Vượt quá giới hạn số câu hỏi/phút (AI_RATE_LIMIT_EXCEEDED)',
  })
  @ApiResponse({
    status: 503,
    description: 'Chưa cấu hình GEMINI_API_KEY hoặc dịch vụ AI tạm gián đoạn',
  })
  ask(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: AskAiDto,
  ) {
    return this.aiService.ask(actor, dto);
  }

  @Get('sessions')
  @Roles(RoleCode.EMPLOYEE)
  @ApiOperation({
    summary:
      'Lấy danh sách các phiên hội thoại với AI Tutor của học viên hiện tại (Chỉ EMPLOYEE)',
  })
  @ApiResponse({ status: 200, description: 'Danh sách phiên hội thoại phân trang' })
  getSessions(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() query: QueryAiSessionsDto,
  ) {
    return this.aiService.getSessions(actor, query);
  }

  @Get('sessions/:id')
  @Roles(RoleCode.EMPLOYEE)
  @ApiOperation({
    summary:
      'Xem chi tiết lịch sử tin nhắn và nguồn trích dẫn của một phiên hội thoại AI (Chỉ EMPLOYEE)',
  })
  @ApiParam({ name: 'id', description: 'ID của phiên hội thoại (sessionId)' })
  @ApiResponse({ status: 200, description: 'Chi tiết phiên hội thoại' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy phiên hội thoại' })
  getSessionDetail(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.aiService.getSessionDetail(id, actor);
  }

  @Delete('sessions/:id')
  @Roles(RoleCode.EMPLOYEE)
  @ApiOperation({
    summary: 'Xóa mềm một phiên hội thoại AI của chính mình (Chỉ EMPLOYEE)',
  })
  @ApiParam({ name: 'id', description: 'ID của phiên hội thoại (sessionId)' })
  @ApiResponse({ status: 200, description: 'Xóa phiên hội thoại thành công' })
  deleteSession(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.aiService.deleteSession(id, actor);
  }

  @Post('index/lesson/:lessonId')
  @Roles(RoleCode.TRAINER, RoleCode.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Lập chỉ mục vector lại cho một bài học cụ thể (Owner TRAINER, ADMIN)',
  })
  @ApiParam({ name: 'lessonId', description: 'ID của bài học cần nhúng vector' })
  @ApiResponse({ status: 200, description: 'Kết quả nhúng vector bài học' })
  indexSingleLesson(
    @Param('lessonId') lessonId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.ragIngestionService.indexLessonByActor(lessonId, actor, true);
  }

  @Post('index/rebuild')
  @Roles(RoleCode.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Quét và nhúng vector toàn bộ học liệu đang hoạt động trong hệ thống (ADMIN – Dùng sau khi nạp seed data)',
  })
  @ApiResponse({ status: 200, description: 'Thống kê kết quả đồng bộ chỉ mục vector' })
  rebuildAll(@Body() dto: RebuildAiIndexDto) {
    return this.ragIngestionService.rebuildAllLessons(dto);
  }
}
