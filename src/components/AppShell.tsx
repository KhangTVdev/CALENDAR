import { useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { fmtTimerClock, usePomodoro } from '../contexts/PomodoroContext';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useRealtimeClockVN } from '../hooks/useClockVN';
import { formatVietnameseLongDate } from '../lib/date';
import { BackupControls } from './BackupControls';

const NAV_ITEMS = [
  { to: '/', label: 'Tổng quan', icon: 'home' },
  { to: '/week', label: 'Thời khóa biểu', icon: 'calendar_view_week' },
  { to: '/month', label: 'Lịch tháng', icon: 'calendar_month' },
  { to: '/habits', label: 'Theo dõi hằng ngày', icon: 'check_circle' },
  { to: '/weight', label: 'Cân nặng & BMI', icon: 'monitoring' },
  { to: '/fitness', label: 'Giáo án gym', icon: 'fitness_center' },
  { to: '/nutrition', label: 'Dinh dưỡng', icon: 'restaurant' },
  { to: '/exam', label: 'Sơ tuyển & VB2', icon: 'assignment' },
  { to: '/pomodoro', label: 'Pomodoro ôn bài', icon: 'timer' },
];

const MOBILE_BOTTOM_ITEMS = [
  { to: '/', label: 'Tổng quan', icon: 'home' },
  { to: '/week', label: 'Tuần', icon: 'calendar_view_week' },
  { to: '/month', label: 'Tháng', icon: 'calendar_month' },
  { to: '/habits', label: 'Việc làm', icon: 'check_circle' },
  { to: '/weight', label: 'Cân nặng', icon: 'monitoring' },
];

const MOBILE_PILLS = [
  { to: '/fitness', label: 'Giáo án gym' },
  { to: '/nutrition', label: 'Dinh dưỡng' },
  { to: '/exam', label: 'Sơ tuyển & VB2' },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth();
  const { isRunning, leftSec } = usePomodoro();
  const online = useOnlineStatus();
  const navigate = useNavigate();
  const location = useLocation();
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const { todayIso, timeText } = useRealtimeClockVN(1000);
  const todayText = formatVietnameseLongDate(todayIso);

  const handleSignOut = async () => {
    setSigningOut(true);
    setSignOutError(null);
    const err = await signOut();
    if (err) setSignOutError(err);
    setSigningOut(false);
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-light-surface text-light-on-surface">
      {/* Desktop Sidebar */}
      <aside className="myflow-sidebar hidden lg:flex lg:w-64 lg:shrink-0 bg-light-surface-container-lowest border-r border-light-outline-variant p-gutter-lg flex-col gap-gutter-xl sticky top-0 self-start">
        <div className="flex items-center justify-between px-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <div className="w-9 h-9 rounded bg-light-primary text-light-on-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                bolt
              </span>
            </div>
            <div className="flex flex-col">
              <span className="font-headline text-title-md text-light-on-surface">MyFlow</span>
              <span className="font-mono text-mono-sm text-light-on-surface-variant">
                Mục tiêu 2027
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <span className="px-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
            Không gian
          </span>
          <nav aria-label="Điều hướng chính" className="flex flex-col gap-gutter-xs">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  isActive
                    ? 'side-nav-btn flex items-center gap-gutter-md px-gutter-md py-gutter-sm rounded-sm bg-light-primary-soft text-light-primary font-label text-label-lg text-left transition-colors duration-state-change'
                    : 'side-nav-btn flex items-center gap-gutter-md px-gutter-md py-gutter-sm rounded-sm text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface font-label text-label-lg text-left transition-colors duration-state-change'
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className="material-symbols-outlined text-title-md"
                      style={{ fontVariationSettings: isActive ? "'FILL' 1" : "'FILL' 0" }}
                      aria-hidden="true"
                    >
                      {item.icon}
                    </span>
                    <span>
                      {item.to === '/pomodoro' && isRunning
                        ? `Đang chạy ${fmtTimerClock(leftSec)}`
                        : item.label}
                    </span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="mt-auto bg-light-surface-container-low border border-light-outline-variant rounded p-gutter-md flex flex-col gap-gutter-xs">
          <span className="font-title text-title-sm text-light-on-surface">Đi từng bước nhỏ</span>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Đều đặn mỗi ngày quan trọng hơn hoàn hảo trong một ngày.
          </p>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col pb-24 lg:pb-gutter-xl">
        {/* Top Header */}
        <header className="app-top-header bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-lg lg:px-gutter-xl py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex items-start justify-between gap-gutter-sm w-full lg:w-auto">
            <div className="flex flex-col min-w-0">
              <span className="font-label text-label-sm text-light-primary uppercase tracking-wider truncate">
                Thức dậy 6h30 · Tập trung · Ngủ 22h45
              </span>
              <h1 className="font-headline text-headline-lg text-light-on-surface">
                Kế hoạch cá nhân
              </h1>
              <p className="font-body text-body-sm text-light-on-surface-variant flex flex-wrap items-center gap-x-2">
                <span>{todayText}</span>
                <span className="font-mono text-mono-sm text-light-primary font-semibold tabular-nums">
                  {timeText} (GMT+7)
                </span>
              </p>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              aria-label="Đăng xuất"
              className="lg:hidden shrink-0 inline-flex items-center gap-1 px-gutter-sm py-1.5 rounded-full bg-light-surface-container-low hover:bg-light-secondary-container text-light-on-surface-variant border border-light-outline-variant font-label text-label-sm"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                logout
              </span>
              <span>{signingOut ? 'Thoát...' : 'Thoát'}</span>
            </button>
          </div>

          <div className="app-top-header-actions flex flex-wrap items-center gap-gutter-sm">
            <BackupControls />

            <button
              type="button"
              onClick={() => navigate('/pomodoro')}
              className={`hidden sm:inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full border font-label text-label-sm transition-colors duration-state-change ${
                isRunning
                  ? 'bg-light-primary text-light-on-primary border-light-primary'
                  : 'bg-light-surface-container-low hover:bg-light-primary-soft text-light-primary border-light-outline-variant'
              }`}
            >
              <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
                timer
              </span>
              <span>
                {isRunning ? `Đang chạy ${fmtTimerClock(leftSec)}` : 'Pomodoro ôn bài'}
              </span>
            </button>

            <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-primary-soft text-light-on-primary-soft border border-light-outline-variant font-mono text-mono-sm tabular-nums">
              <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
                flag
              </span>
              <span>82–84 kg · 04/2027</span>
            </span>

            {user?.email && (
              <span className="hidden md:inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-low text-light-on-surface-variant border border-light-outline-variant font-body text-body-sm max-w-[200px] truncate">
                <span className="material-symbols-outlined text-title-sm shrink-0" aria-hidden="true">
                  account_circle
                </span>
                <span className="truncate">{user.email}</span>
              </span>
            )}

            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="hidden lg:inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest hover:bg-light-secondary-container hover:text-light-on-secondary-container text-light-on-surface-variant border border-light-outline-variant font-label text-label-sm transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
                logout
              </span>
              <span>{signingOut ? 'Đang thoát...' : 'Đăng xuất'}</span>
            </button>
          </div>
        </header>

        {/* Mobile Quick Sub-nav */}
        <div className="lg:hidden bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md py-gutter-xs flex items-center gap-gutter-xs overflow-x-auto">
          {MOBILE_PILLS.map((pill) => {
            const active = location.pathname === pill.to;
            return (
              <NavLink
                key={pill.to}
                to={pill.to}
                className={`mob-pill-btn shrink-0 inline-flex items-center px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm border ${
                  active
                    ? 'bg-light-primary-soft text-light-primary border-light-primary'
                    : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant'
                }`}
              >
                {pill.label}
              </NavLink>
            );
          })}
          <NavLink
            to="/pomodoro"
            className={`mob-pill-btn shrink-0 inline-flex items-center px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm border ${
              location.pathname === '/pomodoro' || isRunning
                ? 'bg-light-primary text-light-on-primary border-light-primary'
                : 'bg-light-primary-soft text-light-primary border-light-primary'
            }`}
          >
            {isRunning ? fmtTimerClock(leftSec) : 'Pomodoro'}
          </NavLink>
        </div>

        {/* Network / Auth Warning Banners */}
        {!online && (
          <div
            role="alert"
            className="mx-gutter-md lg:mx-gutter-xl mt-gutter-md p-gutter-md rounded-sm bg-warning-container text-on-warning-container border border-light-outline-variant font-body text-body-sm flex items-center gap-gutter-sm"
          >
            <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
              wifi_off
            </span>
            <span>
              Đang mất kết nối mạng. Bạn vẫn mở được giao diện đã lưu cache; các thao tác lưu mới
              sẽ báo lỗi rõ ràng thay vì âm thầm mất dữ liệu.
            </span>
          </div>
        )}

        {signOutError && (
          <div
            role="alert"
            className="mx-gutter-md lg:mx-gutter-xl mt-gutter-md p-gutter-md rounded-sm bg-light-secondary-container text-light-on-secondary-container font-body text-body-sm"
          >
            {signOutError}
          </div>
        )}

        <main className="app-main flex-1 w-full max-w-6xl mx-auto p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-lg sm:gap-gutter-xl">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        id="mobileNav"
        aria-label="Điều hướng di động"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-light-surface-container-lowest border-t border-light-outline-variant grid grid-cols-5"
      >
        {MOBILE_BOTTOM_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              `mob-nav-btn flex flex-col items-center justify-center gap-gutter-xs py-gutter-sm font-label text-label-sm ${
                isActive ? 'text-light-primary' : 'text-light-on-surface-variant'
              }`
            }
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              {item.icon}
            </span>
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
