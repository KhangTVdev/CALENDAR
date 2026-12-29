import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import type { MealKey } from '../data/nutrition';
import { todayISOVN } from '../lib/date';
import { formatAppError } from '../lib/errors';
import { requireSupabase } from '../lib/supabase';

export interface UserSettings {
  user_id: string;
  age: number;
  sex: 'm' | 'f';
  activity_level: number;
  goal_kg: number;
  goal_date: string;
  goal_from_date: string;
  goal_from_kg: number;
  gym_start_date: string;
  gym_tang: number | null;
  meal_choices: Record<MealKey, number>;
  pomodoro_auto_break: boolean;
}

export function getDefaultUserSettings(userId: string): UserSettings {
  const today = todayISOVN();
  return {
    user_id: userId,
    age: 23,
    sex: 'm',
    activity_level: 1.375,
    goal_kg: 83,
    goal_date: '2027-04-30',
    goal_from_date: today,
    goal_from_kg: 90,
    gym_start_date: today,
    gym_tang: null,
    meal_choices: { sang: 0, trua: 0, toi: 0, phu: 0 },
    pomodoro_auto_break: true,
  };
}

export function useUserSettings() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['user_settings', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async (): Promise<UserSettings> => {
      const sb = requireSupabase();
      const { data, error } = await sb
        .from('user_settings')
        .select(
          'user_id, age, sex, activity_level, goal_kg, goal_date, goal_from_date, goal_from_kg, gym_start_date, gym_tang, meal_choices, pomodoro_auto_break',
        )
        .eq('user_id', user!.id)
        .maybeSingle();
      if (error) throw error;
      if (!data) return getDefaultUserSettings(user!.id);
      const mc = (data.meal_choices as Record<string, number> | null) ?? {};
      return {
        user_id: data.user_id,
        age: Number(data.age),
        sex: data.sex === 'f' ? 'f' : 'm',
        activity_level: Number(data.activity_level),
        goal_kg: Number(data.goal_kg),
        goal_date: data.goal_date,
        goal_from_date: data.goal_from_date,
        goal_from_kg: Number(data.goal_from_kg),
        gym_start_date: data.gym_start_date,
        gym_tang: data.gym_tang !== null ? Number(data.gym_tang) : null,
        meal_choices: {
          sang: Number(mc.sang ?? 0),
          trua: Number(mc.trua ?? 0),
          toi: Number(mc.toi ?? 0),
          phu: Number(mc.phu ?? 0),
        },
        pomodoro_auto_break: Boolean(data.pomodoro_auto_break),
      };
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (patch: Partial<Omit<UserSettings, 'user_id'>>) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        throw new Error('Bạn đang mất mạng. Không thể lưu cài đặt.');
      }
      const sb = requireSupabase();
      const base = queryClient.getQueryData<UserSettings>(['user_settings', user?.id]) ??
        getDefaultUserSettings(user!.id);
      const next = { ...base, ...patch, user_id: user!.id };
      const { error } = await sb.from('user_settings').upsert(next, { onConflict: 'user_id' });
      if (error) throw error;
      return next;
    },
    onSuccess: (next) => {
      queryClient.setQueryData(['user_settings', user?.id], next);
    },
  });

  return {
    settings: query.data ?? (user ? getDefaultUserSettings(user.id) : null),
    isLoading: query.isLoading,
    loadError: query.isError ? formatAppError(query.error, 'Không tải được cài đặt.') : null,
    updateSettings: updateMutation.mutateAsync,
    isSaving: updateMutation.isPending,
    saveError: updateMutation.isError ? formatAppError(updateMutation.error) : null,
    clearSaveError: updateMutation.reset,
  };
}
