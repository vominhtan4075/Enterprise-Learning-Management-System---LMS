import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { EnrollmentsService } from './enrollments.service.js';
import {
  AssignPathDto,
  CreateEnrollmentDto,
  QueryEnrollmentsDto,
  UpdateEnrollmentDto,
  ExtendProgramDto,
} from './dto/enrollment.dto.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator.js';
import { RoleCode } from '../generated/prisma/enums.js';

@ApiTags('Enrollments')
@ApiBearerAuth()
@Controller()
export class EnrollmentsController {
  constructor(private readonly enrollmentsService: EnrollmentsService) {}

  @Post('enrollments')
  @Roles(RoleCode.HR, RoleCode.TRAINER, RoleCode.ADMIN)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary:
      'Giao khóa học lẻ (courseId) cho cá nhân / danh sách / phòng ban / cấp bậc (HR, TRAINER, ADMIN)',
  })
  @ApiResponse({
    status: 201,
    description:
      'Giao khóa học thành công (Trả về createdCount, skippedCount, enrollmentIds, skipped)',
  })
  @ApiResponse({ status: 409, description: 'Giao đơn lẻ cho học viên đã có bản ghi giao bài' })
  @ApiResponse({
    status: 422,
    description:
      'Khóa học chưa xuất bản hoặc không tìm thấy nhân viên phù hợp',
  })
  assign(
    @Body() dto: CreateEnrollmentDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.enrollmentsService.assign(dto, actor);
  }

  @Post('assignments/path')
  @Roles(RoleCode.HR, RoleCode.ADMIN)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary:
      'Giao lộ trình học tập theo vị trí nhân sự (targetPosition), phòng ban hoặc danh sách nhân viên (HR, ADMIN)',
  })
  @ApiResponse({ status: 201, description: 'Giao lộ trình thành công' })
  @ApiResponse({
    status: 422,
    description: 'Lộ trình sai cấu trúc (PATH_STRUCTURE_INVALID) hoặc không tìm thấy nhân viên',
  })
  assignPath(
    @Body() dto: AssignPathDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.enrollmentsService.assignPath(dto, actor);
  }

  @Get('enrollments')
  @ApiOperation({
    summary:
      'Lấy danh sách ghi danh khóa học & lộ trình (HR/ADMIN: toàn bộ; TRAINER: do mình giao hoặc thuộc khóa học do mình tạo; EMPLOYEE: của chính mình)',
  })
  @ApiResponse({ status: 200, description: 'Danh sách ghi danh phân trang' })
  findAll(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() query: QueryEnrollmentsDto,
  ) {
    return this.enrollmentsService.findAll(actor, query);
  }

  @Post('enrollments/extend')
  @HttpCode(HttpStatus.OK)
  @Roles(RoleCode.HR, RoleCode.TRAINER, RoleCode.ADMIN)
  @ApiOperation({ summary: 'Gia hạn các ghi danh đã chọn trong một hoặc nhiều khóa học và lộ trình' })
  extendProgram(@Body() dto: ExtendProgramDto, @CurrentUser() actor: AuthenticatedUser) {
    return this.enrollmentsService.extendProgram(dto, actor);
  }

  @Put('enrollments/:id')
  @Roles(RoleCode.HR, RoleCode.TRAINER, RoleCode.ADMIN)
  @ApiOperation({
    summary:
      'Gia hạn / cập nhật hạn chót (deadline) của bản ghi giao bài và đặt lại nhắc hạn (HR, ADMIN; TRAINER chỉ sửa bài do mình giao hoặc thuộc khóa học mình tạo)',
  })
  @ApiParam({ name: 'id', description: 'ID của bản ghi giao bài' })
  @ApiResponse({ status: 200, description: 'Cập nhật hạn chót thành công' })
  updateDeadline(
    @Param('id') id: string,
    @Body() dto: UpdateEnrollmentDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.enrollmentsService.updateDeadline(id, dto, actor);
  }

  @Delete('enrollments/:id')
  @Roles(RoleCode.HR, RoleCode.ADMIN)
  @ApiOperation({
    summary:
      'Hủy bản ghi giao bài (HR, ADMIN – Giữ nguyên lịch sử tiến độ UserProgress và QuizAttempt theo D-19)',
  })
  @ApiParam({ name: 'id', description: 'ID của bản ghi giao bài' })
  @ApiResponse({ status: 200, description: 'Xóa bản ghi giao bài thành công' })
  remove(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.enrollmentsService.remove(id, actor);
  }
}
