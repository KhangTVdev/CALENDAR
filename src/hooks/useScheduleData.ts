import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import { addDaysISO, getWeekdayIndexVN, todayISOVN } from '../lib/date';
import { formatAppError } from '../lib/errors';
import { requireSupabase } from '../lib/supabase';
import { tasksFor, type HabitKey, type WeeklyScheduleItem } from '../data/schedule';

export type TaskChecksMap = Record<string, Record<string, boolean>>;
export type HabitChecksMap = Record<string, Record<string, boolean>>;

export interface WeightEntry {
  log_date: string;
  kg: number;
}

export interface UserSettingsOverview {
  goal_kg: number;
  goal_date: string;
  goal_from_kg: number;
}

export function useTaskChecks() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['daily_task_checks', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async (): Promise<TaskChecksMap> => {
      const sb = requireSupabase();
      const { data, error } = await sb
        .from('daily_task_checks')
        .select('log_date, task_name, done')
        .eq('user_id', user!.id);
      if (error) throw error;
      const map: TaskChecksMap = {};
      for (const row of data ?? []) {
        if (!map[row.log_date]) map[row.log_date] = {};
        map[row.log_date][row.task_name] = row.done;
      }
      return map;
    },
  });

  const toggleMutation = useMutation({
    mutationFn: async (vars: { logDate: string; taskName: string; done: boolean }) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        throw new Error('Bạn đang mất mạng. Không thể lưu thay đổi.');
      }
      const sb = requireSupabase();
      const { error } = await sb.from('daily_task_checks').upsert(
        {
          user_id: user!.id,
          log_date: vars.logDate,
          task_name: vars.taskName,
          done: vars.done,
        },
        { onConflict: 'user_id,log_date,task_name' },
      );
      if (error) throw error;
      return vars;
    },
    onMutate: async (vars) => {
      const key = ['daily_task_checks', user?.id];
      await queryClient.cancelQueries({ queryKey: key });
      const prev = queryClient.getQueryData<TaskChecksMap>(key);
      queryClient.setQueryData<TaskChecksMap>(key, (old = {}) => ({
        ...old,
        [vars.logDate]: {
          ...(old[vars.logDate] ?? {}),
          [vars.taskName]: vars.done,
        },
      }));
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(['daily_task_checks', user?.id], ctx.prev);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['daily_task_checks', user?.id] });
    },
  });

  return {
    checks: query.data ?? {},
    isLoading: query.isLoading,
    loadError: query.isError ? formatAppError(query.error, 'Không tải được danh sách việc.') : null,
    toggleTask: toggleMutation.mutateAsync,
    isSaving: toggleMutation.isPending,
    saveError: toggleMutation.isError ? formatAppError(toggleMutation.error) : null,
    clearSaveError: toggleMutation.reset,
  };
}

export function useHabitChecks() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['daily_habit_checks', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async (): Promise<HabitChecksMap> => {
      const sb = requireSupabase();
      const { data, error } = await sb
        .from('daily_habit_checks')
        .select('log_date, habit_key, done')
        .eq('user_id', user!.id);
      if (error) throw error;
      const map: HabitChecksMap = {};
      for (const row of data ?? []) {
        if (!map[row.log_date]) map[row.log_date] = {};
        map[row.log_date][row.habit_key] = row.done;
      }
      return map;
    },
  });

  const toggleMutation = useMutation({
    mutationFn: async (vars: { logDate: string; habitKey: HabitKey; done: boolean }) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        throw new Error('Bạn đang mất mạng. Không thể lưu thói quen.');
      }
      const sb = requireSupabase();
      const { error } = await sb.from('daily_habit_checks').upsert(
        {
          user_id: user!.id,
          log_date: vars.logDate,
          habit_key: vars.habitKey,
          done: vars.done,
        },
        { onConflict: 'user_id,log_date,habit_key' },
      );
      if (error) throw error;
      return vars;
    },
    onMutate: async (vars) => {
      const key = ['daily_habit_checks', user?.id];
      await queryClient.cancelQueries({ queryKey: key });
      const prev = queryClient.getQueryData<HabitChecksMap>(key);
      queryClient.setQueryData<HabitChecksMap>(key, (old = {}) => ({
        ...old,
        [vars.logDate]: {
          ...(old[vars.logDate] ?? {}),
          [vars.habitKey]: vars.done,
        },
      }));
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(['daily_habit_checks', user?.id], ctx.prev);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['daily_habit_checks', user?.id] });
    },
  });

  return {
    habits: query.data ?? {},
    isLoading: query.isLoading,
    loadError: query.isError ? formatAppError(query.error, 'Không tải được thói quen.') : null,
    toggleHabit: toggleMutation.mutateAsync,
    isSaving: toggleMutation.isPending,
    saveError: toggleMutation.isError ? formatAppError(toggleMutation.error) : null,
    clearSaveError: toggleMutation.reset,
  };
}

export function useOverviewMetrics() {
  const { user } = useAuth();

  const weightsQuery = useQuery({
    queryKey: ['weight_logs', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async (): Promise<WeightEntry[]> => {
      const sb = requireSupabase();
      const { data, error } = await sb
        .from('weight_logs')
        .select('log_date, kg')
        .eq('user_id', user!.id)
        .order('log_date', { ascending: true });
      if (error) throw error;
      return (data ?? []).map((r) => ({ log_date: r.log_date, kg: Number(r.kg) }));
    },
  });

  const settingsQuery = useQuery({
    queryKey: ['user_settings', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async (): Promise<UserSettingsOverview | null> => {
      const sb = requireSupabase();
      const { data, error } = await sb
        .from('user_settings')
        .select('goal_kg, goal_date, goal_from_kg')
        .eq('user_id', user!.id)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return {
        goal_kg: Number(data.goal_kg),
        goal_date: data.goal_date,
        goal_from_kg: Number(data.goal_from_kg),
      };
    },
  });

  const weights = weightsQuery.data ?? [];
  const latestWeight = weights.length ? weights[weights.length - 1].kg : 90;
  const startWeight = weights.length ? weights[0].kg : settingsQuery.data?.goal_from_kg ?? 90;
  const goalWeight = settingsQuery.data?.goal_kg ?? 83;

  return {
    latestWeight,
    startWeight,
    goalWeight,
  };
}

export function computeStreak(
  checks: TaskChecksMap,
  refDate: string = todayISOVN(),
  customSchedule?: WeeklyScheduleItem[] | null,
): number {
  let streak = 0;
  for (let i = 0; i < 366; i++) {
    const d = addDaysISO(refDate, -i);
    const list = tasksFor(d, customSchedule);
    const c = checks[d] ?? {};
    const doneCount = list.filter((t) => c[t.name]).length;
    if (doneCount * 2 >= list.length) {
      streak++;
    } else if (i > 0) {
      break;
    }
  }
  return streak;
}

export function computeWeeklyGymStats(
  checks: TaskChecksMap,
  todayIso: string = todayISOVN(),
  customSchedule?: WeeklyScheduleItem[] | null,
) {
  const weekday = getWeekdayIndexVN(todayIso);
  const mondayOffset = -((weekday + 6) % 7);
  const monday = addDaysISO(todayIso, mondayOffset);

  let weekSessions = 0;
  let weekBurned = 0;
  let weekTarget = 0;
  let doneA = false;
  let doneB = false;
  let doneC = false;

  for (let offset = 0; offset < 7; offset++) {
    const dIso = addDaysISO(monday, offset);
    const dayTasks = tasksFor(dIso, customSchedule);
    const dayDone = checks[dIso] ?? {};
    for (const t of dayTasks) {
      if (t.type === 'gym') {
        weekTarget += t.kcal ?? 0;
        if (dayDone[t.name]) {
          weekSessions += 1;
          weekBurned += t.kcal ?? 0;
          if (t.name === 'Gym buổi A') doneA = true;
          if (t.name === 'Gym buổi B') doneB = true;
          if (t.name === 'Gym buổi C') doneC = true;
        }
      }
    }
  }

  let totalBurnedAll = 0;
  let totalSessionsAll = 0;
  for (const dateStr of Object.keys(checks)) {
    const dTasks = tasksFor(dateStr, customSchedule);
    const dDone = checks[dateStr] ?? {};
    for (const t of dTasks) {
      if (t.type === 'gym' && dDone[t.name]) {
        totalBurnedAll += t.kcal ?? 0;
        totalSessionsAll += 1;
      }
    }
  }

  return {
    weekSessions,
    weekBurned,
    weekTarget,
    weekPct: weekTarget ? Math.min(100, Math.round((weekBurned / weekTarget) * 100)) : 0,
    doneA,
    doneB,
    doneC,
    totalBurnedAll,
    totalSessionsAll,
  };
}
