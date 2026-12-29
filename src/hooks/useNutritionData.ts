import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import type { MealKey } from '../data/nutrition';
import { formatAppError } from '../lib/errors';
import { requireSupabase } from '../lib/supabase';

export interface DailyMealRow {
  log_date: string;
  meal_key: MealKey;
  choice_index: number | null;
  is_custom: boolean;
  custom_name: string | null;
  custom_kcal: number | null;
  custom_protein: number | null;
  custom_desc: string | null;
  checked: boolean;
}

export function useNutritionData(logDate: string) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const mealsQuery = useQuery({
    queryKey: ['daily_meal_logs', user?.id, logDate],
    enabled: Boolean(user?.id && logDate),
    queryFn: async (): Promise<Record<MealKey, DailyMealRow>> => {
      const sb = requireSupabase();
      const { data, error } = await sb
        .from('daily_meal_logs')
        .select(
          'log_date, meal_key, choice_index, is_custom, custom_name, custom_kcal, custom_protein, custom_desc, checked',
        )
        .eq('user_id', user!.id)
        .eq('log_date', logDate);
      if (error) throw error;
      const map = {} as Record<MealKey, DailyMealRow>;
      for (const row of data ?? []) {
        map[row.meal_key as MealKey] = row as DailyMealRow;
      }
      return map;
    },
  });

  const waterQuery = useQuery({
    queryKey: ['daily_water_logs', user?.id, logDate],
    enabled: Boolean(user?.id && logDate),
    queryFn: async (): Promise<number> => {
      const sb = requireSupabase();
      const { data, error } = await sb
        .from('daily_water_logs')
        .select('amount_ml')
        .eq('user_id', user!.id)
        .eq('log_date', logDate)
        .maybeSingle();
      if (error) throw error;
      return data ? Number(data.amount_ml) : 0;
    },
  });

  const upsertMealMutation = useMutation({
    mutationFn: async (row: DailyMealRow) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        throw new Error('Bạn đang mất mạng. Không thể lưu bữa ăn.');
      }
      const sb = requireSupabase();
      const { error } = await sb.from('daily_meal_logs').upsert(
        {
          user_id: user!.id,
          ...row,
        },
        { onConflict: 'user_id,log_date,meal_key' },
      );
      if (error) throw error;
      return row;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['daily_meal_logs', user?.id, logDate] });
    },
  });

  const setWaterMutation = useMutation({
    mutationFn: async (amountMl: number) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        throw new Error('Bạn đang mất mạng. Không thể lưu lượng nước.');
      }
      const clamped = Math.max(0, Math.min(4000, amountMl));
      const sb = requireSupabase();
      const { error } = await sb.from('daily_water_logs').upsert(
        {
          user_id: user!.id,
          log_date: logDate,
          amount_ml: clamped,
        },
        { onConflict: 'user_id,log_date' },
      );
      if (error) throw error;
      return clamped;
    },
    onSuccess: (clamped) => {
      queryClient.setQueryData(['daily_water_logs', user?.id, logDate], clamped);
    },
  });

  const error =
    (upsertMealMutation.isError && formatAppError(upsertMealMutation.error)) ||
    (setWaterMutation.isError && formatAppError(setWaterMutation.error)) ||
    (mealsQuery.isError && formatAppError(mealsQuery.error, 'Không tải được thực đơn ngày.')) ||
    (waterQuery.isError && formatAppError(waterQuery.error, 'Không tải được lượng nước.')) ||
    null;

  return {
    mealLogs: mealsQuery.data ?? ({} as Record<MealKey, DailyMealRow>),
    waterMl: waterQuery.data ?? 0,
    isLoading: mealsQuery.isLoading || waterQuery.isLoading,
    error,
    upsertMeal: upsertMealMutation.mutateAsync,
    setWater: setWaterMutation.mutateAsync,
    isSaving: upsertMealMutation.isPending || setWaterMutation.isPending,
    clearError: () => {
      upsertMealMutation.reset();
      setWaterMutation.reset();
    },
  };
}
