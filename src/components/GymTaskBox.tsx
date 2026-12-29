import { useNavigate } from 'react-router-dom';
import {
  drillText,
  EVENT_DRILLS,
  fatOf,
  goalOf,
  GYM_EXERCISES,
  HOME_EXERCISES,
  START_WEIGHTS,
  type GymDay,
} from '../data/fitness';
import { useFitnessData } from '../hooks/useFitnessData';
import { useUserSettings } from '../hooks/useUserSettings';
import { getWeekdayIndexVN, parseISODateNoon } from '../lib/date';
import { ExerciseGuideDetails } from './ExerciseGuideDetails';

interface GymTaskBoxProps {
  taskName: string;
  logDate: string;
}

export function GymTaskBox({ taskName, logDate }: GymTaskBoxProps) {
  const navigate = useNavigate();
  const { settings } = useUserSettings();
  const { benchmarks, sessions, exerciseWeights, saveSession, error } = useFitnessData();

  const dayChar = taskName.slice(-1) as GymDay;
  const day: GymDay = dayChar === 'A' || dayChar === 'B' || dayChar === 'C' ? dayChar : 'A';

  const startIso = settings?.gym_start_date ?? logDate;
  const startNoon = parseISODateNoon(startIso);
  const startWeekday = getWeekdayIndexVN(startIso);
  const monday = new Date(startNoon.getTime());
  monday.setUTCDate(monday.getUTCDate() - ((startWeekday + 6) % 7));

  const targetNoon = parseISODateNoon(logDate);
  const week = Math.max(1, Math.floor((targetNoon.getTime() - monday.getTime()) / 864e5 / 7) + 1);
  const phase = week <= 3 ? 0 : week <= 7 ? 1 : week <= 11 ? 2 : 3;

  const session = sessions[logDate];
  const isHome = Boolean(session?.is_home);
  const exercises = (isHome ? HOME_EXERCISES : GYM_EXERCISES)[day];

  const handleToggleHome = async (checked: boolean) => {
    try {
      await saveSession({
        log_date: logDate,
        is_home: checked,
        completed_exercises: session?.completed_exercises ?? [],
      });
    } catch {
      // error surfaced
    }
  };

  return (
    <div className="px-gutter-md py-gutter-sm text-body-sm bg-light-surface-container-low rounded-sm border border-light-outline-variant mt-1">
      {error && (
        <div className="mb-2 p-2 rounded-xs bg-light-secondary-container text-light-on-secondary-container">
          {error}
        </div>
      )}
      <strong className="text-light-on-surface">
        Bài tập buổi {day} (tuần {week})
      </strong>
      <label className="flex items-center gap-gutter-sm my-1 cursor-pointer">
        <input
          type="checkbox"
          checked={isHome}
          onChange={(e) => handleToggleHome(e.target.checked)}
          className="rounded-xs border-light-outline-variant text-light-primary focus:ring-light-primary"
        />
        <strong>Không đến phòng gym, tập ở nhà</strong>
      </label>

      <ul className="list-disc pl-5 flex flex-col gap-1">
        {EVENT_DRILLS[day].map(([drillName, templates]) => (
          <li key={drillName}>
            <strong>{drillName}</strong>:{' '}
            {drillText(
              drillName,
              templates[phase] ?? '',
              benchmarks.pull,
              settings?.gym_tang ?? null,
            )}
            <ExerciseGuideDetails name={drillName} />
          </li>
        ))}
        {exercises.map((raw) => {
          const [exName, type] = raw.split('|');
          const savedKg = exerciseWeights[exName];
          const startDef = START_WEIGHTS[exName];
          const weightSuffix = savedKg
            ? `, ${savedKg.last_kg} kg`
            : startDef
              ? `, thử ${startDef[0]} kg (${startDef[1]})`
              : '';
          return (
            <li key={exName}>
              <strong>{exName}</strong>: {goalOf(type, week)}
              {weightSuffix}
              <ExerciseGuideDetails name={exName} />
            </li>
          );
        })}
        <li>
          <strong>Cuối buổi</strong>: {fatOf(day, phase, isHome)}
        </li>
      </ul>

      <button
        type="button"
        onClick={() => navigate(`/fitness?day=${day}`)}
        className="mt-2 text-light-primary underline font-label text-label-sm"
      >
        Mở giáo án để đánh dấu từng bài
      </button>
    </div>
  );
}
