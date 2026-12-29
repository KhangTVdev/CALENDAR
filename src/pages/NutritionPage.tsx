import { useState } from 'react';
import {
  computeDayMealSummary,
  NutritionDailyWidget,
} from '../components/NutritionDailyWidget';
import { calculateEnergyPlan } from '../data/nutrition';
import { useNutritionData } from '../hooks/useNutritionData';
import { getDefaultUserSettings, useUserSettings } from '../hooks/useUserSettings';
import { useWeightData } from '../hooks/useWeightData';
import { useTodayISOVN } from '../hooks/useClockVN';
import { useAuth } from '../contexts/AuthContext';

export function NutritionPage() {
  const { user } = useAuth();
  const todayIso = useTodayISOVN();
  const [selectedDate, setSelectedDate] = useState(todayIso);

  const { settings, updateSettings, loadError: settingsLoadError, saveError: settingsSaveError } =
    useUserSettings();
  const { dbWeights, currentWeight } = useWeightData();
  const { mealLogs, waterMl, setWater, error: nutritionError, clearError } =
    useNutritionData(selectedDate);

  const s = settings ?? getDefaultUserSettings(user?.id ?? '');
  const mealSummary = computeDayMealSummary(mealLogs, s.meal_choices);

  const plan = calculateEnergyPlan({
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

  const roundKcal = (n: number) => `${(Math.round(n / 10) * 10).toLocaleString('vi-VN')} kcal`;
  const liters = (waterMl / 1000).toFixed(2).replace(/\.?0+$/, '');

  const handleWaterDelta = async (delta: number) => {
    clearError();
    try {
      await setWater(waterMl + delta);
    } catch {
      // surfaced via nutritionError
    }
  };

  const anyError = settingsSaveError || settingsLoadError || nutritionError;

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

      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div>
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Dinh dưỡng hằng ngày
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Ưu tiên món Việt dễ mua, đủ no và duy trì được lâu dài.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) setSelectedDate(e.target.value);
            }}
            aria-label="Chọn ngày xem thực đơn"
            className="rounded-sm border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-xs font-body text-body-sm text-light-on-surface"
          />
          <span className="font-mono text-mono-sm px-gutter-md py-gutter-xs rounded-xs bg-success-container text-on-success-container">
            2.100–2.200 kcal
          </span>
        </div>
      </div>

      {/* Calo cần tiêu */}
      <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
        <strong className="font-title text-title-md text-light-on-surface">Calo cần tiêu</strong>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-gutter-sm sm:gap-gutter-md font-body text-body-sm">
          <label className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
            <span>Cân mong muốn (kg)</span>
            <input
              type="number"
              min={57}
              max={150}
              step={0.5}
              value={s.goal_kg}
              onChange={(e) => {
                const kg = Math.min(150, Math.max(57, Number(e.target.value) || 83));
                updateSettings({
                  goal_kg: kg,
                  goal_from_date: todayIso,
                  goal_from_kg: currentWeight.kg,
                }).catch(() => {});
              }}
              className="w-full sm:w-24 rounded-sm border-light-outline-variant text-body-sm py-1.5 sm:py-1"
            />
          </label>

          <label className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
            <span>Đến ngày</span>
            <input
              type="date"
              value={s.goal_date}
              onChange={(e) => {
                if (e.target.value > todayIso) {
                  updateSettings({
                    goal_date: e.target.value,
                    goal_from_date: todayIso,
                    goal_from_kg: currentWeight.kg,
                  }).catch(() => {});
                }
              }}
              className="w-full sm:w-auto rounded-sm border-light-outline-variant text-body-sm py-1.5 sm:py-1"
            />
          </label>

          <label className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
            <span>Tuổi</span>
            <input
              type="number"
              min={18}
              max={60}
              value={s.age}
              onChange={(e) => {
                const raw = Number(e.target.value);
                const age = raw >= 18 && raw <= 60 ? raw : 23;
                updateSettings({ age }).catch(() => {});
              }}
              className="w-full sm:w-20 rounded-sm border-light-outline-variant text-body-sm py-1.5 sm:py-1"
            />
          </label>

          <label className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
            <span>Giới tính</span>
            <select
              value={s.sex}
              onChange={(e) =>
                updateSettings({ sex: e.target.value === 'f' ? 'f' : 'm' }).catch(() => {})
              }
              className="w-full sm:w-auto rounded-sm border-light-outline-variant text-body-sm py-1.5 sm:py-1"
            >
              <option value="m">Nam</option>
              <option value="f">Nữ</option>
            </select>
          </label>

          <label className="col-span-2 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
            <span>Vận động</span>
            <select
              value={String(s.activity_level)}
              onChange={(e) =>
                updateSettings({ activity_level: Number(e.target.value) }).catch(() => {})
              }
              className="w-full sm:w-auto rounded-sm border-light-outline-variant text-body-sm py-1.5 sm:py-1 pr-8"
            >
              <option value="1.2">Ít, ngồi nhiều</option>
              <option value="1.375">Nhẹ, gym 1–3 buổi</option>
              <option value="1.55">Vừa, gym 3–5 buổi</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-sm">
          {[
            ['Nghỉ ngơi (BMR)', plan.bmr],
            ['Tiêu mỗi ngày (TDEE)', plan.tdee],
            ['Cần thâm hụt/ngày', plan.deficit],
            ['Nên ăn/ngày', plan.eatTarget],
          ].map(([label, val]) => (
            <div key={String(label)} className="p-gutter-md rounded-sm bg-light-surface-container-low">
              <div className="font-label text-label-sm text-light-on-surface-variant">{label}</div>
              <div className="font-mono text-mono-lg text-light-primary">
                {roundKcal(Number(val))}
              </div>
            </div>
          ))}
        </div>

        <p className="font-body text-body-sm text-light-on-surface-variant">{plan.note}</p>

        <div className="overflow-x-auto">
          <table className="w-full text-left font-body text-body-sm">
            <thead>
              <tr className="border-b border-light-outline-variant">
                <th className="py-1">Mốc</th>
                <th>Dự kiến</th>
                <th>Thực tế</th>
              </tr>
            </thead>
            <tbody>
              {plan.milestones.map((m) => (
                <tr key={m.dateIso} className="border-b border-light-outline-variant">
                  <td className="py-1">{m.dateLabel}</td>
                  <td>{m.planKg.toFixed(1).replace('.', ',')} kg</td>
                  <td>
                    {m.loggedKg !== null
                      ? `${m.loggedKg.toFixed(1).replace('.', ',')} kg${m.statusLabel}`
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg items-stretch">
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <div className="flex items-center justify-between">
            <strong className="font-title text-title-md text-light-on-surface">
              Mục tiêu dinh dưỡng
            </strong>
            <span className="px-gutter-sm py-gutter-xs rounded-xs bg-light-primary-soft text-light-on-primary-soft font-label text-label-sm">
              {selectedDate === todayIso ? 'Hôm nay' : selectedDate}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-gutter-sm">
            <div className="p-gutter-sm bg-light-surface-container-low rounded-sm">
              <div className="font-mono text-title-md sm:text-mono-lg text-light-primary tabular-nums">
                {mealSummary.consumedKcal.toLocaleString('vi-VN')}
              </div>
              <div className="font-body text-body-sm text-light-on-surface-variant">
                kcal đã ăn
              </div>
            </div>
            <div className="p-gutter-sm bg-light-surface-container-low rounded-sm">
              <div className="font-mono text-title-md sm:text-mono-lg text-light-tertiary tabular-nums">
                {mealSummary.consumedProtein}g
              </div>
              <div className="font-body text-body-sm text-light-on-surface-variant">đạm / 130g</div>
            </div>
            <div className="p-gutter-sm bg-light-surface-container-low rounded-sm">
              <div className="font-mono text-title-md sm:text-mono-lg text-light-on-surface tabular-nums">
                {liters} / 2.5L
              </div>
              <div className="font-body text-body-sm text-light-on-surface-variant">
                nước uống
              </div>
            </div>
          </div>

          <div className="p-gutter-md bg-light-surface-container-low rounded-sm flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-gutter-xs">
              <div className="flex items-center gap-gutter-xs">
                <span className="material-symbols-outlined text-title-sm text-light-primary" aria-hidden="true">
                  water_drop
                </span>
                <span className="font-title text-title-sm text-light-on-surface">
                  Theo dõi nước uống ({selectedDate})
                </span>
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
            Chia đạm đều qua các bữa, kết hợp rau và tinh bột vừa đủ.
          </p>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <strong className="font-title text-title-md text-light-on-surface">
              Thực đơn 3 bữa linh hoạt (Đổi món hoặc Tự nhập)
            </strong>
            <span className="font-mono text-mono-sm px-gutter-sm py-gutter-xs rounded-xs bg-success-container text-on-success-container tabular-nums">
              Tổng: ~{mealSummary.totalKcal.toLocaleString('vi-VN')} kcal ·{' '}
              {mealSummary.totalProtein}g đạm
            </span>
          </div>
          <NutritionDailyWidget logDate={selectedDate} />
        </article>
      </div>

      <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-sm">
        <strong className="font-title text-title-md text-light-on-surface">
          Nguyên tắc dễ duy trì
        </strong>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-gutter-md font-body text-body-sm text-light-on-surface-variant pt-gutter-xs">
          <div className="p-gutter-sm bg-light-surface-container-low rounded-sm">
            Ăn đủ 3 bữa, không nhịn để bù calo.
          </div>
          <div className="p-gutter-sm bg-light-surface-container-low rounded-sm">
            Hạn chế nước ngọt, trà sữa và món chiên.
          </div>
          <div className="p-gutter-sm bg-light-surface-container-low rounded-sm">
            Ưu tiên thịt nạc, trứng, sữa, đậu hũ; không cần dùng cá.
          </div>
          <div className="p-gutter-sm bg-light-surface-container-low rounded-sm">
            Mỗi ngày 1–2 phần trái cây. Ngày gym, bữa phụ sữa + chuối (khoảng 200 kcal) tính vào
            mục tiêu: bớt khoảng 1 chén cơm trong ngày.
          </div>
        </div>
      </article>
    </section>
  );
}
