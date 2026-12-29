import { useState, type FormEvent } from 'react';
import { MEAL_OPTIONS, type MealKey } from '../data/nutrition';
import { useNutritionData } from '../hooks/useNutritionData';
import { useUserSettings } from '../hooks/useUserSettings';

export function computeDayMealSummary(
  mealLogs: Record<MealKey, {
    choice_index: number | null;
    is_custom: boolean;
    custom_name: string | null;
    custom_kcal: number | null;
    custom_protein: number | null;
    custom_desc: string | null;
    checked: boolean;
  }>,
  mealChoices: Record<MealKey, number>,
) {
  let totalKcal = 0;
  let totalProtein = 0;
  let consumedKcal = 0;
  let consumedProtein = 0;

  for (const group of MEAL_OPTIONS) {
    const row = mealLogs[group.key];
    const choiceIdxRaw = row?.choice_index ?? mealChoices[group.key] ?? 0;
    const idx = ((choiceIdxRaw % group.items.length) + group.items.length) % group.items.length;
    const preset = group.items[idx];
    const isCustom = Boolean(row?.is_custom && row.custom_name && row.custom_kcal);
    const kcal = isCustom ? row!.custom_kcal! : preset.kcal;
    const protein = isCustom ? (row!.custom_protein ?? 0) : preset.protein;
    const isEaten = Boolean(row?.checked);
    const inTotal = group.key !== 'phu' || isEaten;
    if (inTotal) {
      totalKcal += kcal;
      totalProtein += protein;
    }
    if (isEaten) {
      consumedKcal += kcal;
      consumedProtein += protein;
    }
  }

  return { totalKcal, totalProtein, consumedKcal, consumedProtein };
}

export function NutritionDailyWidget({ logDate }: { logDate: string }) {
  const { settings, updateSettings, saveError: settingsError } = useUserSettings();
  const { mealLogs, isLoading, error, upsertMeal, clearError } = useNutritionData(logDate);

  const [editingKey, setEditingKey] = useState<MealKey | null>(null);
  const [formName, setFormName] = useState('');
  const [formKcal, setFormKcal] = useState('');
  const [formProtein, setFormProtein] = useState('');

  const mealChoices = settings?.meal_choices ?? { sang: 0, trua: 0, toi: 0, phu: 0 };

  const openEdit = (key: MealKey, currentName: string, currentKcal: number, currentProtein: number) => {
    if (editingKey === key) {
      setEditingKey(null);
      return;
    }
    setEditingKey(key);
    setFormName(currentName);
    setFormKcal(String(currentKcal));
    setFormProtein(String(currentProtein));
  };

  const handleSwap = async (key: MealKey) => {
    clearError();
    const group = MEAL_OPTIONS.find((g) => g.key === key);
    if (!group) return;
    const currentRow = mealLogs[key];
    const prevIdx = currentRow?.choice_index ?? mealChoices[key] ?? 0;
    const nextIdx = (prevIdx + 1) % group.items.length;

    try {
      await updateSettings({
        meal_choices: { ...mealChoices, [key]: nextIdx },
      });
      await upsertMeal({
        log_date: logDate,
        meal_key: key,
        choice_index: nextIdx,
        is_custom: false,
        custom_name: null,
        custom_kcal: null,
        custom_protein: null,
        custom_desc: null,
        checked: Boolean(currentRow?.checked),
      });
      setEditingKey(null);
    } catch {
      // surfaced via error
    }
  };

  const handleToggleCheck = async (key: MealKey, checked: boolean) => {
    clearError();
    const currentRow = mealLogs[key];
    try {
      await upsertMeal({
        log_date: logDate,
        meal_key: key,
        choice_index: currentRow?.choice_index ?? mealChoices[key] ?? 0,
        is_custom: Boolean(currentRow?.is_custom),
        custom_name: currentRow?.custom_name ?? null,
        custom_kcal: currentRow?.custom_kcal ?? null,
        custom_protein: currentRow?.custom_protein ?? null,
        custom_desc: currentRow?.custom_desc ?? null,
        checked,
      });
    } catch {
      // surfaced via error
    }
  };

  const handleSaveCustom = async (e: FormEvent, key: MealKey) => {
    e.preventDefault();
    clearError();
    const name = formName.trim();
    const kcal = parseInt(formKcal, 10) || 0;
    const protein = parseInt(formProtein, 10) || 0;
    if (!name || kcal <= 0) return;

    const currentRow = mealLogs[key];
    try {
      await upsertMeal({
        log_date: logDate,
        meal_key: key,
        choice_index: currentRow?.choice_index ?? mealChoices[key] ?? 0,
        is_custom: true,
        custom_name: name,
        custom_kcal: kcal,
        custom_protein: protein,
        custom_desc: 'Món tự nhập theo thực tế hôm nay.',
        checked: Boolean(currentRow?.checked),
      });
      setEditingKey(null);
    } catch {
      // surfaced via error
    }
  };

  const anyError = error || settingsError;

  return (
    <div className="flex flex-col gap-gutter-sm">
      {anyError && (
        <div
          role="alert"
          className="p-gutter-sm rounded-xs bg-light-secondary-container text-light-on-secondary-container font-body text-body-sm"
        >
          {anyError}
        </div>
      )}

      {isLoading ? (
        <p className="font-body text-body-sm text-light-on-surface-variant py-gutter-sm">
          Đang tải thực đơn ngày...
        </p>
      ) : (
        <div className="divide-y divide-light-outline-variant flex flex-col">
          {MEAL_OPTIONS.map((group) => {
            const row = mealLogs[group.key];
            const idxRaw = row?.choice_index ?? mealChoices[group.key] ?? 0;
            const idx = ((idxRaw % group.items.length) + group.items.length) % group.items.length;
            const preset = group.items[idx];
            const isCustom = Boolean(row?.is_custom && row.custom_name && row.custom_kcal);
            const item = isCustom
              ? {
                  name: row!.custom_name!,
                  desc: row!.custom_desc || 'Món tự nhập theo thực tế hôm nay.',
                  kcal: row!.custom_kcal!,
                  protein: row!.custom_protein ?? 0,
                }
              : preset;
            const isEaten = Boolean(row?.checked);
            const isEditing = editingKey === group.key;

            return (
              <div key={group.key} className="py-gutter-md flex flex-col">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
                  <label className="flex items-center gap-gutter-md min-w-0 flex-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isEaten}
                      onChange={(e) => handleToggleCheck(group.key, e.target.checked)}
                      className="w-4 h-4 rounded-xs border-light-outline-variant text-light-primary focus:ring-light-primary shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-gutter-sm mb-0.5">
                        <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant">
                          {group.slot}
                        </span>
                        <span className="font-mono text-mono-sm text-light-tertiary font-semibold">
                          ~{item.kcal} kcal · {item.protein}g đạm
                        </span>
                        {isCustom && (
                          <span className="px-1.5 py-0.5 rounded-xs bg-light-primary-soft text-light-on-primary-soft font-label text-label-sm">
                            Tự nhập
                          </span>
                        )}
                      </div>
                      <p
                        className={`font-title text-title-sm ${
                          isEaten
                            ? 'line-through text-light-on-surface-variant'
                            : 'text-light-on-surface'
                        }`}
                      >
                        {item.name}
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {item.desc}
                      </p>
                    </div>
                  </label>

                  <div className="flex items-center gap-gutter-xs shrink-0">
                    <button
                      type="button"
                      onClick={() => handleSwap(group.key)}
                      className="inline-flex items-center justify-center gap-1 px-gutter-sm py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-low hover:bg-light-primary-soft hover:border-light-primary hover:text-light-primary font-label text-label-sm text-light-on-surface transition-colors duration-state-change"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        swap_horiz
                      </span>
                      Đổi món
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(group.key, item.name, item.kcal, item.protein)}
                      className="inline-flex items-center justify-center gap-1 px-gutter-sm py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-primary-soft hover:border-light-primary hover:text-light-primary font-label text-label-sm text-light-on-surface transition-colors duration-state-change"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        edit
                      </span>
                      Tự nhập
                    </button>
                  </div>
                </div>

                {isEditing && (
                  <form
                    onSubmit={(e) => handleSaveCustom(e, group.key)}
                    className="mt-gutter-sm p-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant flex flex-wrap items-center gap-gutter-sm"
                  >
                    <input
                      type="text"
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder="Tên món (VD: Cơm tấm sườn)"
                      required
                      className="flex-1 min-w-[180px] px-gutter-sm py-1.5 rounded-xs border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-sm text-light-on-surface"
                    />
                    <input
                      type="number"
                      min={50}
                      max={2500}
                      value={formKcal}
                      onChange={(e) => setFormKcal(e.target.value)}
                      placeholder="Kcal"
                      required
                      className="w-24 px-gutter-sm py-1.5 rounded-xs border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-sm text-light-on-surface"
                    />
                    <input
                      type="number"
                      min={0}
                      max={200}
                      value={formProtein}
                      onChange={(e) => setFormProtein(e.target.value)}
                      placeholder="Đạm (g)"
                      required
                      className="w-24 px-gutter-sm py-1.5 rounded-xs border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-sm text-light-on-surface"
                    />
                    <button
                      type="submit"
                      className="px-gutter-md py-1.5 rounded-xs bg-light-primary text-light-on-primary font-label text-label-sm"
                    >
                      Lưu
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingKey(null)}
                      className="px-gutter-sm py-1.5 rounded-xs border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-sm text-light-on-surface-variant"
                    >
                      Hủy
                    </button>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
