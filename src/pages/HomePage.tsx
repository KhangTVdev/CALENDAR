import { Link } from 'react-router-dom';
import {
  computeDayMealSummary,
  NutritionDailyWidget,
} from '../components/NutritionDailyWidget';
import { TaskList } from '../components/TaskList';
import { WeekGrid } from '../components/WeekGrid';
import { useAuth } from '../contexts/AuthContext';
import { calculateEnergyPlan } from '../data/nutrition';
import { bmiText, bmiValue, evaluateDayScheduleAt, tasksFor } from '../data/schedule';
import { useNutritionData } from '../hooks/useNutritionData';
import {
  computeWeeklyGymStats,
  useOverviewMetrics,
  useTaskChecks,
} from '../hooks/useScheduleData';
import { getDefaultUserSettings, useUserSettings } from '../hooks/useUserSettings';
import { useWeeklySchedule } from '../hooks/useWeeklySchedule';
import { useWeightData } from '../hooks/useWeightData';
import { useRealtimeClockVN } from '../hooks/useClockVN';

export function HomePage() {
  const { user } = useAuth();
  const { todayIso, nowMinutes, timeText } = useRealtimeClockVN(15000);
  const { checks, isLoading, loadError, toggleTask, saveError, clearSaveError } = useTaskChecks();
  const { latestWeight, startWeight, goalWeight } = useOverviewMetrics();
  const { dbWeights, currentWeight } = useWeightData();
  const { settings } = useUserSettings();
  const { customSchedule } = useWeeklySchedule();
  const {
    mealLogs,
    waterMl,
    setWater,
    error: nutritionError,
    clearError: clearNutritionError,
  } = useNutritionData(todayIso);

  const s = settings ?? getDefaultUserSettings(user?.id ?? '');
  const mealSummary = computeDayMealSummary(mealLogs, s.meal_choices);
  const energyPlan = calculateEnergyPlan({
    currentKg: currentWeight.kg,
    todayIso,
    age: s.age,
    sex: s.sex,
    activityLevel: s.activity_level,
    goalKg: s.goal_kg,
    goalDate: s.goal_date,
    goalFromDate: s.goal_from_date,
    goalFromKg: s.goal_from_kg,
    weights: dbWeights,
  });

  const todayTasks = tasksFor(todayIso, customSchedule);
  const currentWindow = evaluateDayScheduleAt(todayTasks, nowMinutes);
  const todayDone = checks[todayIso] ?? {};
  const doneCount = todayTasks.filter((t) => todayDone[t.name]).length;
  const dayPct = todayTasks.length ? (doneCount / todayTasks.length) * 100 : 0;

  let todayBurned = 0;
  for (const t of todayTasks) {
    if (t.type === 'gym' && todayDone[t.name]) todayBurned += t.kcal ?? 0;
  }
  const todayNet = Math.round((energyPlan.eatTarget - mealSummary.consumedKcal) / 10) * 10;

  const bmi = bmiValue(latestWeight);
  const gymStats = computeWeeklyGymStats(checks, todayIso, customSchedule);

  const goalPct =
    startWeight <= goalWeight
      ? latestWeight <= goalWeight
        ? 100
        : 0
      : Math.max(
          0,
          Math.min(100, Math.round(((startWeight - latestWeight) / (startWeight - goalWeight)) * 100)),
        );

  const liters = (waterMl / 1000).toFixed(2).replace(/\.?0+$/, '');

  const handleToggle = async (taskName: string, done: boolean) => {
    clearSaveError();
    try {
      await toggleTask({ logDate: todayIso, taskName, done });
    } catch {
      // Error surfaced via saveError
    }
  };

  const handleWaterDelta = async (delta: number) => {
    clearNutritionError();
    try {
      await setWater(waterMl + delta);
    } catch {
      // surfaced via nutritionError
    }
  };

  const anyError = saveError || loadError || nutritionError;

  return (
    <section className="page-panel flex flex-col gap-gutter-lg sm:gap-gutter-xl">
      {anyError && (
        <div
          role="alert"
          className="p-gutter-md rounded-sm bg-light-secondary-container text-light-on-secondary-container font-body text-body-sm"
        >
          {anyError}
        </div>
      )}

      {/* 4 Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-sm sm:gap-gutter-md items-stretch">
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md sm:p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <div className="flex items-center justify-between gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Cân nặng hiện tại
            </span>
            <span className="material-symbols-outlined text-title-md text-light-primary" aria-hidden="true">
              monitor_weight
            </span>
          </div>
          <div className="flex items-baseline gap-gutter-xs">
            <span className="font-mono text-mono-lg text-light-on-surface tabular-nums">
              {latestWeight.toFixed(1)}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">kg</span>
          </div>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Mục tiêu: 82–84 kg
          </span>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md sm:p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <div className="flex items-center justify-between gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Chỉ số BMI
            </span>
            <span className="material-symbols-outlined text-title-md text-light-tertiary" aria-hidden="true">
              health_and_safety
            </span>
          </div>
          <div className="flex items-baseline gap-gutter-xs">
            <span className="font-mono text-mono-lg text-light-on-surface tabular-nums">
              {bmi.toFixed(1)}
            </span>
          </div>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            {bmiText(bmi)}
          </span>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md sm:p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <div className="flex items-center justify-between gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Buổi gym tuần này
            </span>
            <span className="material-symbols-outlined text-title-md text-light-tertiary" aria-hidden="true">
              fitness_center
            </span>
          </div>
          <div className="flex items-baseline gap-gutter-xs">
            <span className="font-mono text-mono-lg text-light-on-surface tabular-nums">
              {gymStats.weekSessions}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">/ 3 buổi</span>
          </div>
          <div className="w-full h-2 bg-light-surface-container rounded-full overflow-hidden">
            <div
              className="h-full bg-light-tertiary transition-all duration-state-change"
              style={{ width: `${Math.min(100, (gymStats.weekSessions / 3) * 100)}%` }}
            />
          </div>
          <span className="font-mono text-mono-sm text-light-tertiary tabular-nums">
            Đã đốt: {gymStats.weekBurned.toLocaleString('vi-VN')} /{' '}
            {gymStats.weekTarget.toLocaleString('vi-VN')} kcal
          </span>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Đủ 3 buổi theo lịch: ~1.350 kcal
          </span>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md sm:p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <div className="flex items-center justify-between gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Việc hôm nay
            </span>
            <span className="material-symbols-outlined text-title-md text-light-primary" aria-hidden="true">
              task_alt
            </span>
          </div>
          <div className="flex items-baseline gap-gutter-xs">
            <span className="font-mono text-mono-lg text-light-on-surface tabular-nums">
              {doneCount}/{todayTasks.length}
            </span>
          </div>
          <div className="w-full h-2 bg-light-surface-container rounded-full overflow-hidden">
            <div
              className="h-full bg-light-primary transition-all duration-state-change"
              style={{ width: `${dayPct}%` }}
            />
          </div>
        </article>
      </div>

      {/* Today Tasks + Goal Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg items-start">
        <div className="lg:col-span-2 flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Kế hoạch hôm nay
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
                Các đầu việc theo lịch tuần của bạn.
              </p>
            </div>
            <Link
              to="/habits"
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-sm text-light-primary hover:bg-light-primary-soft"
            >
              <span>Xem tất cả</span>
              <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md flex flex-col gap-gutter-sm">
            {(currentWindow.activeTask || currentWindow.nextTask) && (
              <div
                className={`p-gutter-sm rounded-sm border flex flex-wrap items-center justify-between gap-gutter-xs text-body-sm ${
                  currentWindow.activeTask
                    ? 'bg-light-primary-soft border-light-primary text-light-on-primary-soft'
                    : 'bg-light-tertiary-container/40 border-light-tertiary text-light-on-tertiary-container'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
                    schedule
                  </span>
                  <span className="truncate">
                    <strong>
                      {currentWindow.activeTask
                        ? `Hiện tại (${timeText.slice(0, 5)}): `
                        : `Sắp tới (${timeText.slice(0, 5)}): `}
                    </strong>
                    {(currentWindow.activeTask ?? currentWindow.nextTask)!.name}
                  </span>
                </div>
                <span className="font-mono text-mono-sm font-semibold shrink-0">
                  {(currentWindow.activeTask ?? currentWindow.nextTask)!.time}
                </span>
              </div>
            )}

            {isLoading ? (
              <p className="font-body text-body-sm text-light-on-surface-variant p-gutter-sm">
                Đang tải kế hoạch hôm nay từ Supabase...
              </p>
            ) : (
              <TaskList logDate={todayIso} doneMap={todayDone} onToggle={handleToggle} />
            )}
          </div>
        </div>

        <div className="flex flex-col gap-gutter-md">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Tiến độ mục tiêu
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Hành trình về 82–84 kg.
            </p>
          </div>
          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <span className="font-mono text-display-md-mobile text-light-primary tabular-nums">
                {goalPct}%
              </span>
              <span className="px-gutter-sm py-gutter-xs rounded-xs bg-light-primary-soft text-light-on-primary-soft font-mono text-mono-sm">
                04/2027
              </span>
            </div>
            <div className="w-full h-2.5 bg-light-surface-container rounded-full overflow-hidden">
              <div
                className="h-full bg-light-primary transition-all duration-state-change"
                style={{ width: `${goalPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
              <span>{startWeight} kg ban đầu</span>
              <span>{goalWeight} kg mục tiêu</span>
            </div>
            <div className="border-t border-light-outline-variant pt-gutter-md flex flex-col gap-gutter-sm font-body text-body-sm text-light-on-surface-variant">
              <div className="flex items-center gap-gutter-sm">
                <span className="material-symbols-outlined text-title-sm text-light-primary" aria-hidden="true">
                  water_drop
                </span>
                <span>Nước mục tiêu: 2–2,5 lít/ngày</span>
              </div>
              <div className="flex items-center gap-gutter-sm">
                <span className="material-symbols-outlined text-title-sm text-light-tertiary" aria-hidden="true">
                  egg_alt
                </span>
                <span>Đạm mục tiêu: khoảng 130 g/ngày</span>
              </div>
              <div className="flex items-center gap-gutter-sm">
                <span className="material-symbols-outlined text-title-sm text-light-on-surface-variant" aria-hidden="true">
                  bedtime
                </span>
                <span>Ngủ 22h45 · Thức dậy 6h30</span>
              </div>
            </div>
          </article>
        </div>
      </div>

      {/* Mini Week */}
      <div className="flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Lịch tuần thu gọn
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
              Bấm vào từng mục trong lưới để xem chi tiết.
            </p>
          </div>
          <Link
            to="/week"
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-sm text-light-primary hover:bg-light-primary-soft"
          >
            <span>Mở thời khóa biểu</span>
            <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
              arrow_forward
            </span>
          </Link>
        </div>
        <WeekGrid mini />
      </div>

      {/* Thực đơn ăn uống và dinh dưỡng */}
      <div className="flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Thực đơn ăn uống và dinh dưỡng
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
              Mục tiêu 2.100–2.200 kcal · ~130 g đạm · 2–2,5 lít nước (không dùng cá).
            </p>
          </div>
          <Link
            to="/nutrition"
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-sm text-light-primary hover:bg-light-primary-soft"
          >
            <span>Mở trang dinh dưỡng</span>
            <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
              arrow_forward
            </span>
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg items-start">
          <article className="lg:col-span-2 bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-sm">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm pb-gutter-xs border-b border-light-outline-variant">
              <strong className="font-title text-title-md text-light-on-surface">
                Thực đơn 3 bữa hôm nay (Đổi món hoặc Tự nhập)
              </strong>
              <span className="font-mono text-mono-sm px-gutter-sm py-gutter-xs rounded-xs bg-success-container text-on-success-container tabular-nums">
                Tổng: ~{mealSummary.totalKcal.toLocaleString('vi-VN')} kcal ·{' '}
                {mealSummary.totalProtein}g đạm
              </span>
            </div>
            <NutritionDailyWidget logDate={todayIso} />
          </article>

          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-xs">
              <strong className="font-title text-title-md text-light-on-surface">
                Theo dõi nạp hôm nay
              </strong>
              <span className="material-symbols-outlined text-title-md text-light-tertiary" aria-hidden="true">
                restaurant
              </span>
            </div>
            <div className="grid grid-cols-2 gap-gutter-sm">
              <div className="p-gutter-sm bg-light-surface-container-low rounded-sm">
                <div className="font-mono text-mono-lg text-light-primary tabular-nums">
                  {mealSummary.consumedKcal.toLocaleString('vi-VN')}
                </div>
                <div className="font-body text-body-sm text-light-on-surface-variant">
                  kcal đã ăn
                </div>
              </div>
              <div className="p-gutter-sm bg-light-surface-container-low rounded-sm">
                <div className="font-mono text-mono-lg text-light-tertiary tabular-nums">
                  {mealSummary.consumedProtein}g
                </div>
                <div className="font-body text-body-sm text-light-on-surface-variant">
                  đạm / 130g
                </div>
              </div>
            </div>

            <div className="p-gutter-md bg-light-surface-container-low rounded-sm flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between gap-gutter-xs">
                <div className="flex items-center gap-gutter-xs">
                  <span className="material-symbols-outlined text-title-sm text-light-primary" aria-hidden="true">
                    water_drop
                  </span>
                  <span className="font-title text-title-sm text-light-on-surface">Nước uống</span>
                </div>
                <span className="font-mono text-mono-sm text-light-primary tabular-nums">
                  {liters} / 2.5 L
                </span>
              </div>
              <div className="w-full h-2 bg-light-surface-container rounded-full overflow-hidden">
                <div
                  className="h-full bg-light-primary transition-all duration-state-change"
                  style={{ width: `${Math.min(100, (waterMl / 2500) * 100)}%` }}
                />
              </div>
              <div className="flex items-center gap-gutter-xs">
                <button
                  type="button"
                  onClick={() => handleWaterDelta(-250)}
                  className="flex-1 px-gutter-sm py-gutter-xs rounded-xs border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container font-mono text-mono-sm text-light-on-surface"
                >
                  -250 ml
                </button>
                <button
                  type="button"
                  onClick={() => handleWaterDelta(250)}
                  className="flex-1 px-gutter-sm py-gutter-xs rounded-xs bg-light-primary text-light-on-primary hover:bg-light-primary-container font-mono text-mono-sm"
                >
                  +250 ml
                </button>
              </div>
            </div>

            <p className="font-body text-body-sm text-light-on-surface-variant">
              Ăn đủ 3 bữa, không nhịn bữa; hạn chế nước ngọt, trà sữa và đồ chiên.
            </p>
          </article>
        </div>
      </div>

      {/* Calorie Stats */}
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div>
            <h3 className="font-title text-title-md text-light-on-surface">
              Thống kê calo hoàn thành
            </h3>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Tổng hợp calo đốt từ các buổi tập đã hoàn thành và cân bằng nạp – đốt hôm nay.
            </p>
          </div>
          <span className="font-mono text-mono-sm px-gutter-md py-gutter-xs rounded-xs bg-light-primary-soft text-light-on-primary-soft tabular-nums">
            {gymStats.weekPct}% mục tiêu tuần
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg">
          <article className="p-gutter-md rounded-sm border border-light-outline-variant bg-light-surface-container-low flex flex-col justify-between gap-gutter-sm">
            <div className="flex items-center justify-between gap-gutter-xs">
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant">
                Calo đốt tuần này
              </span>
              <span className="material-symbols-outlined text-title-md text-light-secondary" aria-hidden="true">
                local_fire_department
              </span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <strong className="font-mono text-mono-lg text-light-on-surface tabular-nums">
                {gymStats.weekBurned.toLocaleString('vi-VN')}
              </strong>
              <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                / {gymStats.weekTarget.toLocaleString('vi-VN')} kcal
              </span>
            </div>
            <div className="h-1.5 bg-light-surface-container rounded-full overflow-hidden">
              <div
                className="h-full bg-light-secondary rounded-full transition-all duration-state-change"
                style={{ width: `${gymStats.weekPct}%` }}
              />
            </div>
            <div className="flex flex-wrap gap-1.5 pt-gutter-xs">
              <span
                className={
                  gymStats.doneA
                    ? 'px-2 py-0.5 rounded-xs bg-success-container text-on-success-container font-label text-label-sm'
                    : 'px-2 py-0.5 rounded-xs bg-light-surface-container text-light-on-surface-variant font-label text-label-sm'
                }
              >
                Buổi A · 420 kcal{gymStats.doneA ? ' ✓' : ''}
              </span>
              <span
                className={
                  gymStats.doneB
                    ? 'px-2 py-0.5 rounded-xs bg-success-container text-on-success-container font-label text-label-sm'
                    : 'px-2 py-0.5 rounded-xs bg-light-surface-container text-light-on-surface-variant font-label text-label-sm'
                }
              >
                Buổi B · 430 kcal{gymStats.doneB ? ' ✓' : ''}
              </span>
              <span
                className={
                  gymStats.doneC
                    ? 'px-2 py-0.5 rounded-xs bg-success-container text-on-success-container font-label text-label-sm'
                    : 'px-2 py-0.5 rounded-xs bg-light-surface-container text-light-on-surface-variant font-label text-label-sm'
                }
              >
                Buổi C · 500 kcal{gymStats.doneC ? ' ✓' : ''}
              </span>
            </div>
          </article>

          <article className="p-gutter-md rounded-sm border border-light-outline-variant bg-light-surface-container-low flex flex-col justify-between gap-gutter-sm">
            <div className="flex items-center justify-between gap-gutter-xs">
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant">
                Nạp &amp; đốt hôm nay
              </span>
              <span className="material-symbols-outlined text-title-md text-light-tertiary" aria-hidden="true">
                balance
              </span>
            </div>
            <div className="grid grid-cols-2 gap-gutter-sm">
              <div className="p-gutter-sm rounded-xs bg-light-surface-container-lowest border border-light-outline-variant">
                <div className="font-body text-body-sm text-light-on-surface-variant">Đã nạp</div>
                <div className="font-mono text-title-md text-light-primary tabular-nums">
                  {mealSummary.consumedKcal.toLocaleString('vi-VN')} kcal
                </div>
              </div>
              <div className="p-gutter-sm rounded-xs bg-light-surface-container-lowest border border-light-outline-variant">
                <div className="font-body text-body-sm text-light-on-surface-variant">Đã đốt</div>
                <div className="font-mono text-title-md text-light-secondary tabular-nums">
                  {todayBurned.toLocaleString('vi-VN')} kcal
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between gap-gutter-xs pt-gutter-xs border-t border-light-outline-variant">
              <span className="font-body text-body-sm text-light-on-surface-variant">
                So với mục tiêu ăn
              </span>
              <span className="font-mono text-mono-sm text-light-on-surface font-semibold tabular-nums">
                {(todayNet >= 0 ? 'Còn ' : 'Vượt ') +
                  Math.abs(todayNet).toLocaleString('vi-VN') +
                  ' kcal'}
              </span>
            </div>
          </article>

          <article className="p-gutter-md rounded-sm border border-light-outline-variant bg-light-surface-container-low flex flex-col justify-between gap-gutter-sm">
            <div className="flex items-center justify-between gap-gutter-xs">
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant">
                Tổng calo đốt tích lũy
              </span>
              <span className="material-symbols-outlined text-title-md text-light-primary" aria-hidden="true">
                emoji_events
              </span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <strong className="font-mono text-mono-lg text-light-tertiary tabular-nums">
                {gymStats.totalBurnedAll.toLocaleString('vi-VN')}
              </strong>
              <span className="font-mono text-mono-sm text-light-on-surface-variant">kcal</span>
            </div>
            <div className="font-title text-title-sm text-light-on-surface">
              <span className="font-mono tabular-nums">
                {gymStats.totalSessionsAll.toLocaleString('vi-VN')}
              </span>{' '}
              buổi gym đã hoàn thành
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Tính trên toàn bộ lịch đã đánh dấu hoàn thành.
            </p>
          </article>
        </div>
      </div>
    </section>
  );
}
