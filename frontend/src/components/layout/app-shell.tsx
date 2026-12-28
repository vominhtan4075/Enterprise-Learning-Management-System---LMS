'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link, { useLinkStatus } from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart2,
  Bell,
  BookOpen,
  CheckCheck,
  ChevronDown,
  House,
  LogOut,
  Menu,
  Pin,
  PinOff,
  UserCircle2,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { getNavItemsForRole, getWorkspaceTheme } from '@/lib/rbac';
import { POSITION_LABELS, ROLE_LABELS, formatDateTime } from '@/lib/formatters';
import { notificationsService } from '@/services/notifications.service';
import { quizzesService } from '@/services/quizzes.service';
import type { NotificationItem } from '@/types/api.types';
import { NavIcon, StaffHeaderContext } from '@/components/ui/primitives';
import { ActionMenu } from '@/components/ui/action-menu';
import { BrandLogo } from '@/components/ui/brand-logo';

function getUserInitials(fullName?: string | null): string {
  if (!fullName) return 'NV';
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'NV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  const prev = parts[parts.length - 2][0] ?? '';
  const last = parts[parts.length - 1][0] ?? '';
  return `${prev}${last}`.toUpperCase();
}

const EMPLOYEE_HEADER_TABS = [
  {
    key: 'home' as const,
    label: 'Trang chủ',
    shortLabel: 'Trang chủ',
    href: '/dashboard',
    match: (path: string) => path === '/dashboard',
  },
  {
    key: 'courses' as const,
    label: 'Khóa học của tôi',
    shortLabel: 'Khóa học',
    href: '/my-learning',
    match: (path: string) =>
      path === '/my-learning' ||
      path.startsWith('/learning-paths/') ||
      path.startsWith('/courses/') ||
      path.startsWith('/quizzes/'),
  },
  {
    key: 'progress' as const,
    label: 'Tiến độ học tập',
    shortLabel: 'Tiến độ',
    href: '/progress',
    match: (path: string) => path.startsWith('/progress'),
  },
];

function LearnerTabIndicator({ active }: { active: boolean }) {
  const { pending } = useLinkStatus();
  if (!active && !pending) return null;
  return (
    <span
      aria-hidden="true"
      className={`absolute inset-x-1/4 top-0 h-[3px] rounded-full md:inset-x-0 md:top-auto md:bottom-0 ${active ? 'bg-[#176552]' : 'loading-placeholder bg-[var(--accent-border)]'}`}
    />
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarPinned, setSidebarPinned] = useState(false);
  const [headerTarget, setHeaderTarget] = useState<HTMLDivElement | null>(null);
  const [inlineActions, setInlineActions] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [recentNotifs, setRecentNotifs] = useState<NotificationItem[]>([]);

  const popoverRef = useRef<HTMLDivElement | null>(null);
  const userMenuRef = useRef<HTMLDivElement | null>(null);

  const theme = getWorkspaceTheme(user?.role);
  const isEmployee = user?.role === 'EMPLOYEE';
  const isClassroomRoute = /^\/courses\/[^/]+$/.test(pathname);
  const navItems = user ? getNavItemsForRole(user.role) : [];

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const res = await notificationsService.getAll({ page: 1, limit: 6 });
      setUnreadCount(res.unreadCount ?? 0);
      setRecentNotifs(res.data ?? []);
    } catch {
      // silent in header poll
    }
  }, [user]);

  useEffect(() => {
    const initial = window.setTimeout(() => {
      void loadNotifications();
    }, 0);
    const timer = window.setInterval(() => {
      void loadNotifications();
    }, 45_000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
    };
  }, [loadNotifications]);

  useEffect(() => {
    const mobile = window.matchMedia('(max-width: 767px)');
    const syncWidth = () => setInlineActions(mobile.matches);
    syncWidth();
    mobile.addEventListener('change', syncWidth);
    return () => mobile.removeEventListener('change', syncWidth);
  }, []);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node)
      ) {
        setNotifOpen(false);
      }
      if (
        userMenuRef.current &&
        !userMenuRef.current.contains(e.target as Node)
      ) {
        setUserMenuOpen(false);
      }
    };
    if (notifOpen || userMenuOpen) {
      document.addEventListener('mousedown', onClickOutside);
    }
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [notifOpen, userMenuOpen]);

  const handleOpenNotification = async (item: NotificationItem) => {
    if (!item.readAt) {
      try {
        await notificationsService.markRead(item.id);
        setUnreadCount((c) => Math.max(0, c - 1));
        setRecentNotifs((list) =>
          list.map((n) =>
            n.id === item.id ? { ...n, readAt: new Date().toISOString() } : n,
          ),
        );
      } catch {
        // ignore
      }
    }
    setNotifOpen(false);
    if (item.refType === 'course' && item.refId) {
      router.push(`/courses/${item.refId}`);
    } else if (
      item.refType === 'path' &&
      item.refId &&
      user?.role !== 'TRAINER'
    ) {
      router.push(`/learning-paths/${item.refId}`);
    } else if (item.refType === 'quiz' && item.refId) {
      const targetHref = await quizzesService.resolveClassroomHref(
        item.refId,
        isEmployee ? '/my-learning' : '/courses',
      );
      router.push(targetHref);
    } else {
      router.push('/notifications');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationsService.markAllRead();
      setUnreadCount(0);
      setRecentNotifs((list) =>
        list.map((n) => ({
          ...n,
          readAt: n.readAt ?? new Date().toISOString(),
        })),
      );
    } catch {
      // ignore
    }
  };

  const notificationBellPopover = (
    <div className="relative" ref={popoverRef}>
      <button
        type="button"
        onClick={() => {
          setNotifOpen((o) => !o);
          setUserMenuOpen(false);
          if (!notifOpen) void loadNotifications();
        }}
        className={`relative flex items-center justify-center transition-colors cursor-pointer ${
          isEmployee
            ? 'h-9 w-9 rounded-full text-[#15221C] hover:bg-[#F3F6F2]'
            : 'size-10 rounded text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] sm:size-8'
        }`}
        aria-label="Thông báo"
      >
        <Bell
          className={isEmployee ? 'h-[19px] w-[19px]' : 'h-[18px] w-[18px]'}
          strokeWidth={1.8}
        />
        {unreadCount > 0 && (
          <span
            className={
              isEmployee
                ? 'absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#D86536] ring-2 ring-white'
                : 'absolute right-1 top-1 flex h-2.5 w-2.5 rounded-full bg-[#D97706] ring-2 ring-white'
            }
          />
        )}
      </button>

      {notifOpen && (
        <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] sm:w-96 rounded-lg border border-[var(--border-default)] bg-white z-50 shadow-sm">
          <div className="flex items-center justify-between border-b border-[var(--border-default)] px-4 py-3">
            <span className="text-sm font-semibold text-[var(--text-primary)]">
              Thông báo ({unreadCount} chưa đọc)
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline cursor-pointer"
              >
                <CheckCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
                {isEmployee ? 'Đọc tất cả' : 'Đánh dấu tất cả đã đọc'}
              </button>
            )}
          </div>
          <div className="max-h-80 divide-y divide-[var(--border-default)] overflow-y-auto">
            {recentNotifs.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs text-[var(--text-muted)]">
                Chưa có thông báo nào.
              </p>
            ) : (
              recentNotifs.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => handleOpenNotification(n)}
                  className={`w-full px-4 py-3 text-left transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer ${
                    !n.readAt ? 'bg-[var(--bg-subtle)]/65' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      {n.title}
                    </p>
                    {!n.readAt && (
                      <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[var(--accent)]" />
                    )}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-[var(--text-secondary)]">
                    {n.body}
                  </p>
                  <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                    {formatDateTime(n.createdAt)}
                  </p>
                </button>
              ))
            )}
          </div>
          <div className="border-t border-[var(--border-default)] px-4 py-2.5 text-center">
            <Link
              href="/notifications"
              onClick={() => setNotifOpen(false)}
              className="text-xs font-medium text-[var(--accent)] hover:underline"
            >
              {isEmployee ? 'Xem toàn bộ trung tâm thông báo →' : 'Xem tất cả thông báo'}
            </Link>
          </div>
        </div>
      )}
    </div>
  );

  // ===========================================================================
  // 1. EMPLOYEE LAYOUT: NO SIDEBAR — TOP HORIZONTAL TAB HEADER (nova / learn)
  // ===========================================================================
  if (!user) return null;

  if (isEmployee) {
    const initials = getUserInitials(user.fullName);
    const userSubLabel =
      user.department?.trim() ||
      POSITION_LABELS[user.position] ||
      user.position;

    const renderEmployeeTabIcon = (
      key: (typeof EMPLOYEE_HEADER_TABS)[number]['key'],
    ) => {
      const cls = 'h-[18px] w-[18px] shrink-0';
      if (key === 'home') {
        return <House className={cls} strokeWidth={1.8} />;
      }
      if (key === 'courses') {
        return <BookOpen className={cls} strokeWidth={1.8} />;
      }
      return <BarChart2 className={cls} strokeWidth={1.8} />;
    };

    return (
      <div
        data-theme="employee"
        className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col pb-[var(--learner-nav,0px)] [--portal-header-height:56px]"
      >
        <header className="sticky top-0 z-30 h-[var(--portal-header-height)] shrink-0 border-b border-[#EAECE6] bg-white">
          <div className="mx-auto flex h-full max-w-[1328px] items-center justify-between gap-3 px-5 lg:px-6 xl:px-10">
            {/* Left: nova / learn + Horizontal Navigation Tabs */}
            <div className="flex h-full shrink-0 items-center gap-6 lg:gap-9 xl:gap-[104px]">
              <Link
                href="/dashboard"
                className="inline-flex items-baseline select-none leading-none hover:opacity-90"
              >
                <span className="text-[22px] font-bold tracking-[-0.55px] text-[#176552]">
                  nova
                </span>
                <span className="ml-1.5 mr-1 text-[17px] font-normal text-[#96A4AB]">
                  /
                </span>
                <span className="text-[17px] font-medium text-[#586760]">
                  learn
                </span>
              </Link>

              <nav
                aria-label="Điều hướng học viên"
                className="fixed inset-x-0 bottom-0 grid h-[var(--learner-nav,auto)] grid-cols-3 border-t border-[#E2E7DF] bg-white pb-[env(safe-area-inset-bottom,0px)] md:static md:flex md:h-full md:items-center md:gap-5 md:border-0 md:pb-0 lg:gap-7 xl:gap-11"
              >
                {EMPLOYEE_HEADER_TABS.map((tab) => {
                  const active = tab.match(pathname);
                  return (
                    <Link
                      key={tab.href}
                      href={tab.href}
                      aria-current={active ? 'page' : undefined}
                      className={`relative inline-flex h-full flex-col items-center justify-center gap-1 whitespace-nowrap text-xs transition-colors md:flex-row md:gap-1.5 md:text-sm xl:gap-2 ${
                        active
                          ? 'font-semibold text-[#176552]'
                          : 'font-medium text-[#586760] hover:text-[#15221C]'
                      }`}
                    >
                      {renderEmployeeTabIcon(tab.key)}
                      <span className="lg:hidden">{tab.shortLabel}</span>
                      <span className="hidden lg:inline">{tab.label}</span>
                      <LearnerTabIndicator active={active} />
                    </Link>
                  );
                })}
              </nav>
            </div>

            {/* Right: Bell + Initials Avatar + User Info + Chevron */}
            <div className="flex min-w-0 items-center gap-2.5 xl:gap-4">
              {notificationBellPopover}

              <div className="relative min-w-0" ref={userMenuRef}>
                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen((v) => !v);
                    setNotifOpen(false);
                  }}
                  className="flex max-w-full items-center gap-2.5 rounded-lg py-1 pl-1 pr-1 text-left transition-colors hover:bg-[#F3F6F2] cursor-pointer"
                >
                  <span className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full bg-[#E6F2EC] text-xs font-bold text-[#176552]">
                    {initials}
                  </span>
                  <div className="hidden min-w-0 lg:block">
                    <p className="truncate text-[13.5px] font-semibold leading-tight text-[#15221C]">
                      {user.fullName}
                    </p>
                    <p className="mt-0.5 truncate text-[12px] font-normal leading-tight text-[#586760]">
                      {userSubLabel}
                    </p>
                  </div>
                  <ChevronDown
                    className="ml-0.5 xl:ml-2.5 h-4 w-4 shrink-0 text-[#586760]"
                    strokeWidth={1.75}
                  />
                </button>

                {userMenuOpen && (
                  <div className="absolute right-0 mt-2 w-56 rounded-xl border border-[#E2E7DF] bg-white py-1.5 z-50 shadow-sm">
                    <Link
                      href="/profile"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-sm text-[#15221C] hover:bg-[#F3F6F2]"
                    >
                      <UserCircle2
                        className="h-4 w-4 text-[#176552]"
                        strokeWidth={1.75}
                      />
                      Hồ sơ & Bảo mật
                    </Link>
                    <Link
                      href="/notifications"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center justify-between px-4 py-2 text-sm text-[#15221C] hover:bg-[#F3F6F2]"
                    >
                      <span className="flex items-center gap-2.5">
                        <Bell
                          className="h-4 w-4 text-[#176552]"
                          strokeWidth={1.75}
                        />
                        Thông báo của tôi
                      </span>
                      {unreadCount > 0 && (
                        <span className="rounded bg-[#E6F2EC] px-1.5 py-0.5 text-[11px] font-semibold text-[#145343] tabular-nums">
                          {unreadCount}
                        </span>
                      )}
                    </Link>
                    <div className="my-1 border-t border-[#E8ECE5]" />
                    <button
                      type="button"
                      onClick={logout}
                      className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm text-rose-700 hover:bg-rose-50 cursor-pointer"
                    >
                      <LogOut className="h-4 w-4" strokeWidth={1.75} />
                      Đăng xuất
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <main
          className={
            isClassroomRoute
              ? 'w-full flex-1'
              : 'mx-auto w-full max-w-[1328px] flex-1 px-5 pt-4 pb-8 sm:px-8 sm:pt-5 lg:px-10'
          }
        >
          {children}
        </main>
      </div>
    );
  }

  // ===========================================================================
  // 2. STAFF LAYOUT (ADMIN, HR, TRAINER): SOFT OCEAN BLUE SIDEBAR + HEADER
  // ===========================================================================
  const isNavActive = (href: string) =>
    pathname === href ||
    (href !== '/dashboard' && pathname.startsWith(`${href}/`));

  const sections = [
    { key: 'main', label: 'Đào tạo' },
    { key: 'monitoring', label: 'Theo dõi và báo cáo' },
    { key: 'management', label: 'Quản trị hệ thống' },
  ];
  const accountItems = navItems.filter((item) => item.section === 'account');

  const pinLabel = sidebarPinned
    ? 'Bỏ ghim thanh điều hướng'
    : 'Ghim thanh điều hướng';
  const renderSidebarContent = () => (
    <div className="flex h-full flex-col overflow-hidden bg-[var(--bg-sidebar)] text-[var(--text-primary)]">
      <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-[var(--border-default)] px-4 lg:justify-start lg:px-2">
        <button
          type="button"
          onClick={() => setSidebarPinned((pinned) => !pinned)}
          title={pinLabel}
          aria-label={pinLabel}
          aria-pressed={sidebarPinned}
          className="hidden size-10 shrink-0 cursor-pointer items-center justify-center rounded text-[var(--text-secondary)] hover:bg-white/80 lg:inline-flex"
        >
          {sidebarPinned ? (
            <PinOff className="size-4" />
          ) : (
            <Pin className="size-4" />
          )}
        </button>
        <div className="shrink-0">
          <BrandLogo href="/dashboard" />
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded p-1 lg:hidden text-[var(--text-secondary)]"
          aria-label="Đóng menu"
        >
          <X className="h-4 w-4" strokeWidth={1.75} />
        </button>
      </div>

      <nav
        className="flex-1 space-y-3 overflow-x-hidden overflow-y-auto px-2 py-3 [scrollbar-width:thin]"
        onClick={() => setMobileOpen(false)}
      >
        {sections.map(({ key, label }) => {
          const items = navItems.filter((item) => item.section === key);
          if (!items.length) return null;
          return (
            <div key={key} className="space-y-0.5">
              <p className="staff-section-label flex h-5 items-center whitespace-nowrap px-2.5 text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {label}
              </p>
              {items.map((item) => {
                const active = isNavActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-label={item.label}
                    aria-current={active ? 'page' : undefined}
                    className={`flex h-9 items-center gap-3 rounded px-3 text-[13px] font-medium transition-colors max-lg:min-h-11 ${active ? 'bg-[var(--accent)] text-white' : 'text-[var(--text-secondary)] hover:bg-white/70 hover:text-[var(--text-primary)]'}`}
                  >
                    <NavIcon icon={item.icon} />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          );
        })}
      </nav>
      <div className="border-t border-[var(--border-default)] p-2">
        <ActionMenu
          label={`Tài khoản của ${user.fullName}`}
          align="left"
          className="flex w-full items-center gap-2 rounded px-1 py-1.5 text-left hover:bg-white/70"
          trigger={
            <>
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white text-xs font-semibold text-[var(--accent)]">
                {getUserInitials(user.fullName)}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[13px] font-semibold">
                  {user.fullName}
                </span>
                <span className="truncate text-xs text-[var(--text-secondary)]">
                  {ROLE_LABELS[user.role]}
                </span>
              </span>
              <ChevronDown className="size-4 shrink-0" />
            </>
          }
        >
          {accountItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
            >
              <NavIcon icon={item.icon} />
              {item.label}
            </Link>
          ))}
          <button
            type="button"
            onClick={logout}
            title="Đăng xuất"
            className="text-rose-700"
          >
            <LogOut className="size-4" />
            Đăng xuất
          </button>
        </ActionMenu>
      </div>
    </div>
  );

  return (
    <div
      data-theme={theme}
      className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex"
    >
      <div
        className={`sticky top-0 z-40 hidden h-dvh shrink-0 lg:block ${sidebarPinned ? 'w-[212px]' : 'w-14'}`}
      >
        <aside
          className="staff-sidebar h-full border-r border-[var(--border-default)]"
          data-pinned={sidebarPinned}
        >
          {renderSidebarContent()}
        </aside>
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/35"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-60 h-full border-r border-[var(--border-default)]">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col [--portal-header-height:3rem]">
        <header className="sticky top-0 z-30 flex h-[var(--portal-header-height)] shrink-0 items-center gap-1 border-b border-[var(--border-default)] bg-white px-2 sm:gap-3 sm:px-4">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="grid size-10 shrink-0 place-items-center text-[var(--text-secondary)] lg:hidden"
            aria-label="Mở menu"
          >
            <Menu className="size-5" />
          </button>
          <div
            ref={setHeaderTarget}
            className="peer flex min-w-0 flex-1 empty:hidden"
          />
          <span className="hidden flex-1 truncate text-sm font-medium text-[var(--text-secondary)] peer-empty:block">
            Trung tâm điều hành
          </span>
          {notificationBellPopover}
        </header>

        <main
          className={
            isClassroomRoute
              ? 'w-full flex-1'
              : 'w-full flex-1 px-3 py-3 sm:px-4'
          }
        >
          <StaffHeaderContext.Provider
            value={{ target: headerTarget, inlineActions }}
          >
            {children}
          </StaffHeaderContext.Provider>
        </main>
      </div>
    </div>
  );
}
