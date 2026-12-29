import { useState } from 'react';
import { TaskList } from '../components/TaskList';
import { HABIT_ITEMS, tasksFor, type HabitKey } from '../data/schedule';
import { computeStreak, useHabitChecks, useTaskChecks } from '../hooks/useScheduleData';
import { useTodayISOVN } from '../hooks/useClockVN';
import { useWeeklySchedule } from '../hooks/useWeeklySchedule';
import { parseISODateNoon, VN_TIMEZONE } from '../lib/date';

export function HabitsPage() {
  const todayIso = useTodayISOVN();
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);

  const {
    checks,
    isLoading: tasksLoading,
    loadError: tasksLoadError,
    toggleTask,
    saveError: tasksSaveError,
    clearSaveError: clearTasksError,
  } = useTaskChecks();

  const {
    habits,
    isLoading: habitsLoading,
    loadError: habitsLoadError,
    toggleHabit,
    saveError: habitsSaveError,
    clearSaveError: clearHabitsError,
  } = useHabitChecks();

  const { customSchedule } = useWeeklySchedule();

  const dayTasks = tasksFor(selectedDate, customSchedule);
  const doneMap = checks[selectedDate] ?? {};
  const doneCount = dayTasks.filter((t) => doneMap[t.name]).length;
  const streak = computeStreak(checks, todayIso, customSchedule);

  const habitTitle =
    'Danh sách · ' +
    parseISODateNoon(selectedDate).toLocaleDateString('vi-VN', {
      timeZone: VN_TIMEZONE,
      weekday: 'long',
      day: 'numeric',
      month: 'numeric',
    });

  const handleToggleTask = async (taskName: string, done: boolean) => {
    clearTasksError();
    try {
      await toggleTask({ logDate: selectedDate, taskName, done });
    } catch {
      // surfaced via tasksSaveError
    }
  };

  const handleToggleHabit = async (habitKey: HabitKey, done: boolean) => {
    clearHabitsError();
    try {
      await toggleHabit({ logDate: selectedDate, habitKey, done });
    } catch {
      // surfaced via habitsSaveError
    }
  };

  const anyError = tasksSaveError || habitsSaveError || tasksLoadError || habitsLoadError;

  return (
    <section className="page-panel flex flex-col gap-gutter-lg">
      {anyError && (
        <div
          role="alert"
          className="p-gutter-md rounded-sm bg-light-secondary-container text-light-on-secondary-container font-body text-body-sm"
        >
          {anyError}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Theo dõi hằng ngày
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Tích vào từng việc khi hoàn thành. Dữ liệu tự lưu lên Supabase theo từng ngày.
          </p>
        </div>
        <input
          type="date"
          value={selectedDate}
          onChange={(e) => {
            if (e.target.value) setSelectedDate(e.target.value);
          }}
          className="rounded-sm border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-xs font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg items-start">
        <article className="lg:col-span-2 bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
            <strong className="font-title text-title-md text-light-on-surface">{habitTitle}</strong>
            <span className="font-mono text-mono-sm px-gutter-sm py-gutter-xs rounded-xs bg-light-primary-soft text-light-on-primary-soft tabular-nums">
              {doneCount}/{dayTasks.length} · chuỗi {streak} ngày
            </span>
          </header>

          {tasksLoading ? (
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Đang tải danh sách việc...
            </p>
          ) : (
            <TaskList logDate={selectedDate} doneMap={doneMap} onToggle={handleToggleTask} />
          )}
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
          <h3 className="font-title text-title-md text-light-on-surface">Thói quen nền tảng</h3>
          {habitsLoading ? (
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Đang tải thói quen...
            </p>
          ) : (
            <div className="flex flex-col gap-gutter-sm">
              {HABIT_ITEMS.map((item) => {
                const checked = Boolean((habits[selectedDate] ?? {})[item.key]);
                return (
                  <label
                    key={item.key}
                    className="flex items-center gap-gutter-sm font-body text-body-md text-light-on-surface cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => handleToggleHabit(item.key, e.target.checked)}
                      className="w-4 h-4 rounded-xs border-light-outline-variant text-light-primary focus:ring-light-primary"
                    />
                    <span>{item.label}</span>
                  </label>
                );
              })}
            </div>
          )}

          <div className="bg-warning-container text-on-warning-container rounded p-gutter-md font-body text-body-sm">
            Ngày bận rộn, hãy ưu tiên hoàn thành việc quan trọng nhất thay vì cố nhồi tất cả vào
            buổi tối.
          </div>
        </article>
      </div>
    </section>
  );
}
