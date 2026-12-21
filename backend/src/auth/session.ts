import { createHash, randomBytes } from 'node:crypto';
import { HttpStatus } from '@nestjs/common';
import { BusinessException } from '../common/exceptions/business.exception.js';
import { ErrorCode } from '../common/constants/error-codes.js';
import type { AuthSession } from '../generated/prisma/client.js';

export const SESSION_MS = 8 * 60 * 60 * 1000;

export const newRefreshToken = () => randomBytes(32).toString('base64url');
export const refreshHash = (value: string) =>
  createHash('sha256').update(value).digest('hex');

export function activeSession(id: string) {
  return { id, expiresAt: { gt: new Date() } };
}

export function sessionInfo(session: Pick<AuthSession, 'id' | 'expiresAt'>) {
  return {
    id: session.id,
    expiresAt: session.expiresAt.getTime(),
  };
}

export function expiredSession() {
  return new BusinessException(
    ErrorCode.AUTH_UNAUTHORIZED,
    'Phiên đăng nhập đã hết hiệu lực. Vui lòng đăng nhập lại.',
    HttpStatus.UNAUTHORIZED,
  );
}
