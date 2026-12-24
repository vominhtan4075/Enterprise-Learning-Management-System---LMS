import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Ip,
  Req,
  Res,
  Headers,
  ForbiddenException,
  Post,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Request, Response, CookieOptions } from 'express';
import { expiredSession } from './session.js';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service.js';
import { ChangePasswordDto, LoginDto, UpdateProfileDto } from './dto/auth.dto.js';
import { Public } from '../common/decorators/public.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator.js';

// Playwright runs all suites and retries from one IP on its own test server.
const LOGIN_LIMIT_PER_MINUTE =
  process.env.NODE_ENV === 'test' && process.env.LMS_E2E === 'true' ? 30 : 10;

const COOKIE_NAME = 'lms_refresh';
const COOKIE_OPTIONS: CookieOptions = {
  path: '/api/v1/auth',
  httpOnly: true,
  secure: true,
  sameSite: 'strict',
};

function sendTokens(res: Response, result: Awaited<ReturnType<AuthService['login']>>) {
  const { refreshToken, ...response } = result;
  res.setHeader('Cache-Control', 'no-store');
  res.cookie(COOKIE_NAME, refreshToken, {
    ...COOKIE_OPTIONS,
    expires: new Date(result.session.expiresAt),
  });
  return response;
}

function checkOrigin(request: Request) {
  const origin = request.get('origin');
  if (
    origin &&
    !process.env.CORS_ORIGINS?.split(',').some((item) => item.trim() === origin) &&
    origin !== request.protocol + '://' + request.get('host')
  ) {
    throw new ForbiddenException('Nguồn yêu cầu không hợp lệ.');
  }
}

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Throttle({ default: { limit: LOGIN_LIMIT_PER_MINUTE, ttl: 60_000 } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Đăng nhập bằng email và mật khẩu để nhận JWT Access Token',
  })
  @ApiResponse({
    status: 200,
    description: 'Đăng nhập thành công và trả về accessToken kèm thông tin user',
  })
  @ApiResponse({
    status: 401,
    description: 'Sai email/mật khẩu hoặc tài khoản bị vô hiệu hóa',
  })
  async login(
    @Body() dto: LoginDto,
    @Ip() clientIp: string,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    checkOrigin(request);
    return sendTokens(response, await this.authService.login(dto, clientIp));
  }

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cấp lại Access Token, giữ nguyên thời hạn 8 giờ từ lúc đăng nhập' })
  async refresh(
    @Req() request: Request,
    @Headers('x-lms-session') sid: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    checkOrigin(request);
    const token = request.headers.cookie
      ?.split(';')
      .map((item) => item.trim())
      .find((item) => item.startsWith(COOKIE_NAME + '='))
      ?.slice(COOKIE_NAME.length + 1);
    if (!token || !sid || sid.length !== 36 || token.length !== 43) {
      throw expiredSession();
    }
    return sendTokens(response, await this.authService.refresh(sid, token));
  }

  @ApiBearerAuth()
  @Get('me')
  @ApiOperation({ summary: 'Lấy thông tin hồ sơ người dùng đang đăng nhập' })
  @ApiResponse({ status: 200, description: 'Thông tin hồ sơ người dùng' })
  getMe(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.getMe(user.id);
  }

  @ApiBearerAuth()
  @Put('me')
  @ApiOperation({ summary: 'Cập nhật họ tên hiển thị của người dùng hiện tại' })
  @ApiResponse({ status: 200, description: 'Cập nhật hồ sơ thành công' })
  updateMe(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateProfileDto) {
    return this.authService.updateMe(user.id, dto);
  }

  @ApiBearerAuth()
  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Đổi mật khẩu và tự động thu hồi hiệu lực các token cũ',
  })
  @ApiResponse({ status: 200, description: 'Đổi mật khẩu thành công' })
  async changePassword(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ChangePasswordDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.changePassword(user.id, dto);
    response.clearCookie(COOKIE_NAME, COOKIE_OPTIONS);
    return result;
  }

  @ApiBearerAuth()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Đăng xuất trên trình duyệt hiện tại' })
  @ApiResponse({ status: 200, description: 'Đăng xuất thành công' })
  async logout(
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) response: Response,
  ) {
    if (!user.sid) throw expiredSession();
    const result = await this.authService.logout(user.id, user.sid);
    response.clearCookie(COOKIE_NAME, COOKIE_OPTIONS);
    return result;
  }
}
