import { evaluateDayScheduleAt, getEventStyle, tasksFor, taskUniqueKey } from '../data/schedule';
import { useRealtimeClockVN } from '../hooks/useClockVN';
import { useWeeklySchedule } from '../hooks/useWeeklySchedule';
import { GymTaskBox } from './GymTaskBox';
import { StudySessionBox } from './StudySessionBox';

interface TaskListProps {
  logDate: string;
  doneMap: Record<string, boolean>;
  onToggle: (taskName: string, done: boolean) => void;
  disabled?: boolean;
}

export function TaskList({ logDate, doneMap, onToggle, disabled = false }: TaskListProps) {
  const { customSchedule } = useWeeklySchedule();
  const { todayIso, nowMinutes } = useRealtimeClockVN(15000);
  const tasks = tasksFor(logDate, customSchedule);

  const isToday = logDate === todayIso;
  const windowStatus = isToday ? evaluateDayScheduleAt(tasks, nowMinutes) : null;

  return (
    <div className="flex flex-col gap-gutter-sm">
      {tasks.map((t) => {
        const isDone = Boolean(doneMap[t.name]);
        const key = taskUniqueKey(t);
        const isActiveNow = Boolean(windowStatus?.activeTaskKeys.has(key));
        const isNextUp = Boolean(windowStatus?.nextTaskKey === key);

        const rowClasses = isActiveNow
          ? isDone
            ? 'border-light-primary ring-2 ring-light-primary/30 bg-success-container/50'
            : 'border-light-primary ring-2 ring-light-primary/40 bg-light-primary-soft'
          : isNextUp && !isDone
            ? 'border-light-tertiary bg-light-tertiary-container/35'
            : isDone
              ? 'border-light-outline-variant bg-light-surface-container-low opacity-85'
              : `border-light-outline-variant hover:border-light-primary ${getEventStyle(t)}`;

        const kcalBadge = t.kcal ? (
          isDone ? (
            <span className="px-1.5 py-0.5 rounded-xs bg-success-container text-on-success-container font-mono text-mono-sm shrink-0">
              Đã đốt ~{t.kcal} kcal
            </span>
          ) : (
            <span className="px-1.5 py-0.5 rounded-xs bg-light-secondary-container text-light-on-secondary-container font-mono text-mono-sm shrink-0">
              ~{t.kcal} kcal
            </span>
          )
        ) : null;

        return (
          <div key={`${t.time}-${t.name}`} className="flex flex-col gap-1">
            <label
              className={`flex flex-wrap sm:flex-nowrap items-center gap-gutter-sm sm:gap-gutter-md p-gutter-sm sm:p-gutter-md rounded-sm border cursor-pointer transition-colors duration-state-change ${rowClasses}`}
            >
              <input
                type="checkbox"
                checked={isDone}
                disabled={disabled}
                onChange={(e) => onToggle(t.name, e.target.checked)}
                className="w-4 h-4 rounded-xs border-light-outline-variant text-light-primary focus:ring-light-primary shrink-0"
              />
              <span
                className={`font-title text-title-sm flex-1 min-w-0 ${
                  isDone
                    ? 'line-through text-light-on-surface-variant'
                    : isActiveNow
                      ? 'text-light-primary font-semibold'
                      : ''
                }`}
              >
                {t.name}
              </span>

              {isActiveNow && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs bg-light-primary text-light-on-primary font-label text-[11px] shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                  Đang diễn ra
                </span>
              )}

              {!isActiveNow && isNextUp && !isDone && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded-xs bg-light-tertiary-container text-light-on-tertiary-container font-label text-[11px] shrink-0">
                  Sắp tới
                </span>
              )}

              {kcalBadge}
              <span
                className={`font-mono text-mono-sm shrink-0 ${
                  isActiveNow ? 'text-light-primary font-semibold' : 'opacity-80'
                }`}
              >
                {t.time}
              </span>
            </label>

            {['study', 'zoom'].includes(t.type) && <StudySessionBox sessionName={t.name} />}

            {t.type === 'gym' && <GymTaskBox taskName={t.name} logDate={logDate} />}
          </div>
        );
      })}
    </div>
  );
}
