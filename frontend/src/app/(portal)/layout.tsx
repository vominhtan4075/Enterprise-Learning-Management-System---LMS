'use client';

import React, { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { RefreshCw, ShieldAlert, WifiOff } from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { LearnerDataProvider } from '@/context/learner-data';
import { canAccessRoute } from '@/lib/rbac';
import { AppShell } from '@/components/layout/app-shell';
import { Button, EmptyState } from '@/components/ui/primitives';

export default function PortalProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const {
    user,
    isLoading,
    isRefreshingProfile,
    hasConnectionError,
    refreshProfile,
  } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;
    if (!user && !hasConnectionError) {
      router.replace('/login');
      return;
    }
    if (user?.mustChangePassword) {
      router.replace('/change-password');
    }
  }, [user, isLoading, hasConnectionError, router]);

  if (isLoading || (!user && !hasConnectionError) || user?.mustChangePassword) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)]">
        <p className="text-sm text-[var(--text-secondary)]">
          Đang xác thực phiên làm việc...
        </p>
      </div>
    );
  }

  if (hasConnectionError && !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] px-5">
        <ConnectionErrorNotice
          isRefreshing={isRefreshingProfile}
          onRetry={() => void refreshProfile()}
        />
      </div>
    );
  }

  if (!user) return null;

  const permitted = canAccessRoute(pathname, user.role);

  return (
    <AppShell>
      {hasConnectionError && (
        <ConnectionErrorNotice
          isRefreshing={isRefreshingProfile}
          onRetry={() => void refreshProfile()}
          compact
        />
      )}
      {permitted ? (
        <LearnerDataProvider key={`${user.id}:${user.role}`}>
          {children}
        </LearnerDataProvider>
      ) : (
        <EmptyState
          icon={<ShieldAlert className="h-5 w-5" strokeWidth={1.75} />}
          title="Bạn không có quyền truy cập khu vực này"
          description="Tài khoản hiện tại không thuộc nhóm vai trò được cấp phép cho trang quản trị này."
          action={
            <Button onClick={() => router.push('/dashboard')}>
              Quay về trang Tổng quan
            </Button>
          }
        />
      )}
    </AppShell>
  );
}

function ConnectionErrorNotice({
  isRefreshing,
  onRetry,
  compact = false,
}: {
  isRefreshing: boolean;
  onRetry: () => void;
  compact?: boolean;
}) {
  return (
    <div
      role="alert"
      className={`flex w-full flex-col gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-950 sm:flex-row sm:items-center sm:justify-between ${compact ? 'mb-4' : 'max-w-xl'}`}
    >
      <div className="flex items-start gap-3">
        <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
        <div>
          <p className="text-sm font-semibold">Không thể kết nối Backend</p>
          <p className="mt-1 text-sm text-amber-900">
            {compact
              ? 'Đang hiển thị thông tin phiên đã lưu. Một số thao tác có thể chưa hoạt động.'
              : 'Phiên đăng nhập được giữ lại. Hãy kiểm tra kết nối rồi thử tải lại hồ sơ.'}
          </p>
        </div>
      </div>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        loading={isRefreshing}
        leftIcon={<RefreshCw className="h-4 w-4" />}
        onClick={onRetry}
        className="shrink-0 border-amber-300 bg-white text-amber-900 hover:bg-amber-100"
      >
        Thử lại
      </Button>
    </div>
  );
}
