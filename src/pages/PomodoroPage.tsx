import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  fmtMinutesVN,
  fmtTimerClock,
  POMODORO_PRESETS,
  POMODORO_SUBJECTS,
  usePomodoro,
} from '../contexts/PomodoroContext';

export function PomodoroPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    totalSec,
    leftSec,
    isRunning,
    mode,
    subject,
    autoBreak,
    statusText,
    todayLogs,
    todaySessionsCount,
    todayTotalMinutes,
    errorMsg,
    clearError,
    toggleStartPause,
    add5Minutes,
    resetTimer,
    finishSessionEarly,
    setPreset,
    setSubject,
    setAutoBreak,
  } = usePomodoro();

  const [customMins, setCustomMins] = useState('');

  // Support deep link from WeekGrid "Bấm giờ X phút"
  useEffect(() => {
    const navState = location.state as { mins?: number; subject?: string } | null;
    if (navState?.mins) {
      setPreset(navState.mins, 'focus', navState.subject);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate, setPreset]);

  const progressRatio =
    totalSec > 0 ? Math.max(0, Math.min(100, (leftSec / totalSec) * 100)) : 0;

  const startLabel = isRunning
    ? 'Tạm dừng'
    : leftSec < totalSec && leftSec > 0
      ? 'Tiếp tục'
      : 'Bắt đầu';

  const modeBadge =
    mode === 'shortBreak'
      ? {
          text: 'Nghỉ ngắn',
          cls: 'px-gutter-sm py-0.5 rounded-xs bg-light-tertiary-container text-light-on-tertiary-container font-label text-label-sm',
        }
      : mode === 'longBreak'
        ? {
            text: 'Nghỉ dài',
            cls: 'px-gutter-sm py-0.5 rounded-xs bg-success-container text-on-success-container font-label text-label-sm',
          }
        : {
            text: 'Tập trung',
            cls: 'px-gutter-sm py-0.5 rounded-xs bg-light-primary-soft text-light-primary font-label text-label-sm',
          };

  const cycleCount =
    todaySessionsCount % 4 || (todaySessionsCount > 0 ? 4 : 0);

  const handleCustomSubmit = (e: FormEvent) => {
    e.preventDefault();
    const v = parseInt(customMins, 10);
    if (v >= 1 && v <= 300) {
      setPreset(v, 'focus');
      setCustomMins('');
    }
  };

  return (
    <section className="page-panel flex flex-col gap-gutter-lg">
      {errorMsg && (
        <div
          role="alert"
          className="w-full max-w-3xl mx-auto p-gutter-md rounded-sm bg-light-secondary-container text-light-on-secondary-container font-body text-body-sm flex items-center justify-between gap-gutter-sm"
        >
          <span>{errorMsg}</span>
          <button type="button" onClick={clearError} className="underline shrink-0">
            Ẩn
          </button>
        </div>
      )}

      <div className="w-full max-w-3xl mx-auto flex flex-col gap-gutter-lg">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Pomodoro ôn bài
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Chọn môn, chọn thời gian rồi bấm Bắt đầu.
            </p>
          </div>
          <Link
            to="/exam"
            className="px-gutter-md py-gutter-xs rounded-sm border font-label text-label-sm bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant hover:bg-light-primary-soft hover:text-light-primary"
          >
            Sơ tuyển &amp; VB2 →
          </Link>
        </div>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col items-center gap-gutter-lg text-center">
          {/* Subject buttons */}
          <div className="flex flex-wrap justify-center gap-gutter-sm">
            {POMODORO_SUBJECTS.map((subj) => {
              const active = subj === subject;
              return (
                <button
                  key={subj}
                  type="button"
                  onClick={() => setSubject(subj)}
                  className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-sm transition-colors duration-state-change ${
                    active
                      ? 'bg-light-primary-soft text-light-primary'
                      : 'bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  {subj}
                </button>
              );
            })}
          </div>

          {/* Preset buttons */}
          <div className="flex flex-wrap justify-center gap-gutter-sm">
            {POMODORO_PRESETS.map((preset) => {
              const active =
                totalSec === preset.mins * 60 && mode === preset.mode;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setPreset(preset.mins, preset.mode)}
                  className={`px-gutter-md py-gutter-xs rounded-sm border font-label text-label-sm transition-colors duration-state-change ${
                    active
                      ? 'bg-light-primary-soft text-light-primary border-light-primary'
                      : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant hover:bg-light-primary-soft'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {/* Timer Display */}
          <div className="flex flex-col items-center gap-gutter-sm w-full">
            <div className="flex flex-wrap justify-center items-center gap-gutter-sm">
              <span className={modeBadge.cls}>{modeBadge.text}</span>
              <span className="font-label text-label-sm text-light-on-surface">
                {mode === 'focus' ? subject : 'Thư giãn mắt & uống nước'}
              </span>
            </div>

            <div
              role="timer"
              aria-live="off"
              className="font-mono text-light-on-surface tabular-nums"
              style={{ fontSize: 'clamp(42px, 13vw, 64px)', lineHeight: 1.15, fontWeight: 600 }}
            >
              {fmtTimerClock(leftSec)}
            </div>

            <span className="font-body text-body-sm text-light-on-surface-variant">
              {statusText}
            </span>

            <div className="w-full h-2 rounded-full overflow-hidden bg-light-surface-container">
              <div
                className={`h-full transition-all duration-state-change ${
                  mode === 'focus' ? 'bg-light-primary' : 'bg-light-tertiary'
                }`}
                style={{ width: `${progressRatio}%` }}
              />
            </div>
          </div>

          {/* Start / Pause */}
          <button
            type="button"
            onClick={toggleStartPause}
            className="w-full max-w-xs inline-flex items-center justify-center gap-gutter-xs py-gutter-md rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-title text-title-md transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              {isRunning ? 'pause' : 'play_arrow'}
            </span>
            <span>{startLabel}</span>
          </button>

          {/* Secondary controls */}
          <div className="flex flex-wrap justify-center gap-gutter-sm">
            <button
              type="button"
              onClick={add5Minutes}
              className="px-gutter-md py-gutter-sm rounded-sm border bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container font-label text-label-lg"
            >
              +5 phút
            </button>
            <button
              type="button"
              onClick={resetTimer}
              className="px-gutter-md py-gutter-sm rounded-sm border bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container font-label text-label-lg"
            >
              Đặt lại
            </button>
            <button
              type="button"
              onClick={finishSessionEarly}
              className="px-gutter-md py-gutter-sm rounded-sm border bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container font-label text-label-lg"
            >
              Hoàn thành phiên
            </button>
          </div>

          {/* Auto break & custom minutes */}
          <div className="w-full flex flex-wrap items-center justify-between gap-gutter-sm border-t border-light-outline-variant pt-gutter-md font-body text-body-sm">
            <label className="flex items-center gap-gutter-xs cursor-pointer">
              <input
                type="checkbox"
                checked={autoBreak}
                onChange={(e) => setAutoBreak(e.target.checked)}
                className="rounded-xs border-light-outline-variant text-light-primary focus:ring-light-primary"
              />
              <span>Tự chuyển sang nghỉ</span>
            </label>

            <form onSubmit={handleCustomSubmit} className="flex items-center gap-gutter-xs">
              <input
                type="number"
                min={1}
                max={300}
                value={customMins}
                onChange={(e) => setCustomMins(e.target.value)}
                placeholder="Số phút"
                className="w-24 rounded-sm border-light-outline-variant text-body-sm py-1"
              />
              <button
                type="submit"
                className="px-gutter-md py-gutter-xs rounded-sm border font-label text-label-sm bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant hover:bg-light-primary-soft"
              >
                Đặt
              </button>
            </form>
          </div>
        </article>

        {/* Today's study stats */}
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md font-body text-body-sm">
          <div className="flex items-center justify-between">
            <strong className="font-title text-title-md">Hôm nay</strong>
            <div className="flex gap-gutter-xs" aria-label="Chu kỳ 4 phiên">
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  className={`w-3 h-3 rounded-full ${
                    i < cycleCount
                      ? 'bg-light-primary'
                      : 'bg-light-surface-container border border-light-outline-variant'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-gutter-sm text-center">
            <div className="p-gutter-md rounded-sm bg-light-surface-container-low">
              <div className="font-mono text-mono-lg text-light-primary">
                {todaySessionsCount}
              </div>
              <div className="text-light-on-surface-variant">số phiên</div>
            </div>
            <div className="p-gutter-md rounded-sm bg-light-surface-container-low">
              <div className="font-mono text-mono-lg text-light-primary">
                {fmtMinutesVN(todayTotalMinutes)}
              </div>
              <div className="text-light-on-surface-variant">thời gian học</div>
            </div>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            {todayLogs.length === 0 ? (
              <span>Chưa có phiên ôn nào hôm nay.</span>
            ) : (
              todayLogs
                .slice(-4)
                .reverse()
                .map((x) => (
                  <div key={x.id} className="flex items-center justify-between gap-gutter-xs">
                    <span>{x.subject}</span>
                    <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                      {fmtMinutesVN(x.minutes)} · {x.logged_at_time}
                    </span>
                  </div>
                ))
            )}
          </div>
        </article>
      </div>
    </section>
  );
}
