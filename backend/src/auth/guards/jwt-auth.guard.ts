import {
  ExecutionContext,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import {
  ALLOW_API_KEY,
  IS_PUBLIC_KEY,
} from '../../common/decorators/public.decorator.js';
import { BusinessException } from '../../common/exceptions/business.exception.js';
import { ErrorCode } from '../../common/constants/error-codes.js';

/**
 * Guard JWT toàn cục (APP_GUARD) – mặc định mọi route bắt buộc token, trừ `@Public()`
 * hoặc route có `@AllowApiKey()` đi kèm header `x-api-key` (sẽ do `ApiKeyGuard` kiểm định).
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  override canActivate(context: ExecutionContext) {
    const targets = [context.getHandler(), context.getClass()];

    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) {
      return true;
    }

    if (this.reflector.getAllAndOverride<boolean>(ALLOW_API_KEY, targets)) {
      const request = context
        .switchToHttp()
        .getRequest<{ headers?: Record<string, unknown> }>();
      if (request?.headers?.['x-api-key'] !== undefined) {
        return true;
      }
    }

    return super.canActivate(context);
  }

  override handleRequest<TUser = unknown>(
    err: unknown,
    user: TUser,
  ): TUser {
    if (err instanceof BusinessException) {
      throw err;
    }
    if (err || !user) {
      throw new BusinessException(
        ErrorCode.AUTH_UNAUTHORIZED,
        'Vui lòng đăng nhập để truy cập tài nguyên này.',
        HttpStatus.UNAUTHORIZED,
      );
    }
    return user;
  }
}
