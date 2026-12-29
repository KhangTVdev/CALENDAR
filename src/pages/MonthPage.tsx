import { useEffect, useState } from 'react';
import { TaskList } from '../components/TaskList';
import { tasksFor, WEEK_DAY_LABELS } from '../data/schedule';
import { useTaskChecks } from '../hooks/useScheduleData';
import { useTodayISOVN } from '../hooks/useClockVN';
import { useWeeklySchedule } from '../hooks/useWeeklySchedule';
import { formatVietnameseLongDate } from '../lib/date';

function toISOMonthDay(year: number, monthIndex: number, day: number): string {
  const dt = new Date(Date.UTC(year, monthIndex, day, 5, 0, 0));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function MonthPage() {
  const todayIso = useTodayISOVN();
  const [todayYear, todayMonth] = todayIso.split('-').map(Number);

  const [viewMonth, setViewMonth] = useState<{ year: number; month: number }>({
    year: todayYear,
    month: todayMonth - 1,
  });
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [popupOpen, setPopupOpen] = useState<boolean>(false);

  const { checks, isLoading, loadError, toggleTask, saveError, clearSaveError } = useTaskChecks();
  const { customSchedule } = useWeeklySchedule();

  useEffect(() => {
    if (!popupOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('[data-photo-lightbox]')) {
        setPopupOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [popupOpen]);

  const { year, month } = viewMonth;
  const monthLabel = new Date(Date.UTC(year, month, 15, 5, 0, 0)).toLocaleDateString('vi-VN', {
    month: 'long',
    year: 'numeric',
  });

  const firstWeekday = new Date(Date.UTC(year, month, 1, 5, 0, 0)).getUTCDay();
  const startOffset = (firstWeekday + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const daysInPrevMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

  const cells = Array.from({ length: 42 }, (_, i) => {
    const n = i - startOffset + 1;
    let cellYear = year;
    let cellMonth = month;
    let dayNum = n;
    const dim = n < 1 || n > daysInMonth;

    if (n < 1) {
      cellMonth = month - 1;
      if (cellMonth < 0) {
        cellMonth = 11;
        cellYear -= 1;
      }
      dayNum = daysInPrevMonth + n;
    } else if (n > daysInMonth) {
      cellMonth = month + 1;
      if (cellMonth > 11) {
        cellMonth = 0;
        cellYear += 1;
      }
      dayNum = n - daysInMonth;
    }

    const iso = toISOMonthDay(cellYear, cellMonth, dayNum);
    return { iso, dayNum, dim };
  });

  const shiftMonth = (delta: number) => {
    setViewMonth((prev) => {
      const next = new Date(Date.UTC(prev.year, prev.month + delta, 1));
      return { year: next.getUTCFullYear(), month: next.getUTCMonth() };
    });
  };

  const handleToggle = async (taskName: string, done: boolean) => {
    clearSaveError();
    try {
      await toggleTask({ logDate: selectedDate, taskName, done });
    } catch {
      // surfaced via saveError
    }
  };

  const selectedDayTasks = tasksFor(selectedDate, customSchedule);
  const selectedDayDoneCount = selectedDayTasks.filter(
    (t) => (checks[selectedDate] ?? {})[t.name],
  ).length;

  return (
    <section className="page-panel flex flex-col gap-gutter-lg">
      {(loadError || saveError) && (
        <div
          role="alert"
          className="p-gutter-md rounded-sm bg-light-secondary-container text-light-on-secondary-container font-body text-body-sm"
        >
          {saveError || loadError}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <h2 className="font-headline text-headline-md text-light-on-surface">Lịch tháng</h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Bấm vào một ngày bất kỳ để mở popup xem và cập nhật công việc.
          </p>
        </div>

        <div className="flex items-center gap-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xs">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Tháng trước"
            className="w-8 h-8 rounded-xs hover:bg-light-surface-container-low flex items-center justify-center text-light-on-surface"
          >
            <span className="material-symbols-outlined text-title-md">chevron_left</span>
          </button>
          <strong className="font-title text-title-sm text-light-on-surface px-gutter-sm min-w-28 text-center capitalize">
            {monthLabel}
          </strong>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Tháng sau"
            className="w-8 h-8 rounded-xs hover:bg-light-surface-container-low flex items-center justify-center text-light-on-surface"
          >
            <span className="material-symbols-outlined text-title-md">chevron_right</span>
          </button>
        </div>
      </div>

      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded overflow-hidden">
        <div className="grid grid-cols-7">
          {WEEK_DAY_LABELS.map((label) => (
            <div
              key={label}
              className="bg-light-surface-container-low p-gutter-sm text-center font-label text-label-sm text-light-on-surface-variant border-b border-light-outline-variant"
            >
              {label}
            </div>
          ))}

          {cells.map((cell) => {
            const isToday = cell.iso === todayIso;
            const isSelected = cell.iso === selectedDate;
            const dayTasks = tasksFor(cell.iso, customSchedule);
            const dayDoneMap = checks[cell.iso] ?? {};
            const doneCount = dayTasks.filter((t) => Boolean(dayDoneMap[t.name])).length;
            const isAllDone = dayTasks.length > 0 && doneCount === dayTasks.length;
            const keyEvents = dayTasks.filter((t) => ['gym', 'study', 'zoom'].includes(t.type));

            const cellBgClass = isAllDone
              ? isSelected
                ? 'bg-success-container ring-2 ring-inset ring-light-primary'
                : cell.dim
                  ? 'bg-success-container/60 opacity-75'
                  : 'bg-success-container hover:brightness-95'
              : isSelected
                ? 'bg-light-primary-soft ring-2 ring-inset ring-light-primary'
                : cell.dim
                  ? 'bg-light-surface-container-low text-light-on-surface-variant opacity-60'
                  : 'bg-light-surface-container-lowest hover:bg-light-surface-container-low';

            return (
              <button
                key={cell.iso}
                type="button"
                aria-label={`${cell.iso}${isAllDone ? ' (Đã hoàn thành hết công việc)' : ''}`}
                onClick={() => {
                  setSelectedDate(cell.iso);
                  setPopupOpen(true);
                }}
                className={`h-14 sm:h-20 border-t border-r border-light-outline-variant p-gutter-xs flex flex-col items-stretch justify-between text-left transition-colors duration-state-change ${cellBgClass}`}
              >
                <div className="flex items-center justify-between gap-0.5 w-full">
                  <span
                    className={`w-6 h-6 rounded-xs flex items-center justify-center font-mono text-mono-sm tabular-nums ${
                      isToday
                        ? 'bg-light-primary text-light-on-primary'
                        : isAllDone
                          ? 'text-on-success-container font-semibold'
                          : ''
                    }`}
                  >
                    {cell.dayNum}
                  </span>

                  {isAllDone ? (
                    <span
                      title="Hoàn thành hết công việc trong ngày"
                      className="inline-flex items-center justify-center w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-on-success-container text-white shrink-0"
                    >
                      <span className="material-symbols-outlined text-[12px] sm:text-[14px]" aria-hidden="true">
                        check
                      </span>
                    </span>
                  ) : doneCount > 0 ? (
                    <span className="hidden sm:inline font-mono text-[10px] text-light-on-surface-variant tabular-nums">
                      {doneCount}/{dayTasks.length}
                    </span>
                  ) : null}
                </div>

                <div className="flex gap-1 flex-wrap">
                  {keyEvents.slice(0, 4).map((e) => (
                    <span
                      key={e.name}
                      className={`w-2 h-2 rounded-full ${
                        e.type === 'gym'
                          ? 'bg-light-tertiary'
                          : e.type === 'zoom'
                            ? 'bg-light-secondary'
                            : 'bg-light-primary'
                      }`}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-gutter-md font-body text-body-sm text-light-on-surface-variant">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-on-success-container text-white">
            <span className="material-symbols-outlined text-[11px]" aria-hidden="true">
              check
            </span>
          </span>
          <span>Hoàn thành 100% công việc ngày</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-light-primary" />
          <span>Tự học</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-light-secondary" />
          <span>Zoom</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-light-tertiary" />
          <span>Gym</span>
        </span>
      </div>

      {/* Popup chi tiết ngày đã chọn */}
      {popupOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Chi tiết ngày ${selectedDate}`}
          onClick={() => setPopupOpen(false)}
          className="fixed inset-0 z-40 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-gutter-lg"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-2xl max-h-[90dvh] overflow-y-auto bg-light-surface-container-lowest border border-light-outline-variant rounded-t-lg sm:rounded shadow-xl flex flex-col"
          >
            <header className="sticky top-0 z-10 bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-lg py-gutter-md flex items-start justify-between gap-gutter-md">
              <div className="min-w-0">
                <h3 className="font-headline text-title-md text-light-on-surface capitalize">
                  {formatVietnameseLongDate(selectedDate)}
                </h3>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Đã xong {selectedDayDoneCount}/{selectedDayTasks.length} việc ({selectedDate})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPopupOpen(false)}
                aria-label="Đóng chi tiết ngày"
                className="shrink-0 px-gutter-sm py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container font-label text-label-sm text-light-on-surface-variant"
              >
                Đóng ×
              </button>
            </header>

            <div className="p-gutter-lg">
              {isLoading ? (
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Đang tải công việc...
                </p>
              ) : (
                <TaskList
                  logDate={selectedDate}
                  doneMap={checks[selectedDate] ?? {}}
                  onToggle={handleToggle}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
