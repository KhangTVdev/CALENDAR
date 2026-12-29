import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import type { FitnessMetricKey } from '../data/fitness';
import { formatAppError } from '../lib/errors';
import { requireSupabase } from '../lib/supabase';

export interface GymExerciseWeight {
  exercise_name: string;
  first_kg: number;
  last_kg: number;
  is_test: boolean;
}

export interface GymSessionRow {
  log_date: string;
  is_home: boolean;
  completed_exercises: string[];
}

export function useFitnessData() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const benchmarksQuery = useQuery({
    queryKey: ['fitness_benchmarks', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async (): Promise<Record<FitnessMetricKey, string>> => {
      const sb = requireSupabase();
      const { data, error } = await sb
        .from('fitness_benchmarks')
        .select('metric_key, value_text')
        .eq('user_id', user!.id);
      if (error) throw error;
      const map = { r100: '', r1500: '', jump: '', pull: '' } as Record<FitnessMetricKey, string>;
      for (const row of data ?? []) {
        map[row.metric_key as FitnessMetricKey] = row.value_text ?? '';
      }
      return map;
    },
  });

  const sessionsQuery = useQuery({
    queryKey: ['gym_sessions', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async (): Promise<Record<string, GymSessionRow>> => {
      const sb = requireSupabase();
      const { data, error } = await sb
        .from('gym_sessions')
        .select('log_date, is_home, completed_exercises')
        .eq('user_id', user!.id);
      if (error) throw error;
      const map: Record<string, GymSessionRow> = {};
      for (const row of data ?? []) {
        map[row.log_date] = {
          log_date: row.log_date,
          is_home: Boolean(row.is_home),
          completed_exercises: Array.isArray(row.completed_exercises)
            ? row.completed_exercises
            : [],
        };
      }
      return map;
    },
  });

  const weightsQuery = useQuery({
    queryKey: ['gym_exercise_weights', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async (): Promise<Record<string, GymExerciseWeight>> => {
      const sb = requireSupabase();
      const { data, error } = await sb
        .from('gym_exercise_weights')
        .select('exercise_name, first_kg, last_kg, is_test')
        .eq('user_id', user!.id);
      if (error) throw error;
      const map: Record<string, GymExerciseWeight> = {};
      for (const row of data ?? []) {
        map[row.exercise_name] = {
          exercise_name: row.exercise_name,
          first_kg: Number(row.first_kg),
          last_kg: Number(row.last_kg),
          is_test: Boolean(row.is_test),
        };
      }
      return map;
    },
  });

  const saveBenchmarkMutation = useMutation({
    mutationFn: async (vars: { metricKey: FitnessMetricKey; valueText: string }) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        throw new Error('Bạn đang mất mạng. Không thể lưu chỉ số thể lực.');
      }
      const sb = requireSupabase();
      const { error } = await sb.from('fitness_benchmarks').upsert(
        {
          user_id: user!.id,
          metric_key: vars.metricKey,
          value_text: vars.valueText,
        },
        { onConflict: 'user_id,metric_key' },
      );
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fitness_benchmarks', user?.id] });
    },
  });

  const saveSessionMutation = useMutation({
    mutationFn: async (vars: {
      log_date: string;
      is_home: boolean;
      completed_exercises: string[];
      syncTaskCheck?: { taskName: string; done: boolean };
    }) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        throw new Error('Bạn đang mất mạng. Không thể lưu buổi tập.');
      }
      const sb = requireSupabase();
      const { error } = await sb.from('gym_sessions').upsert(
        {
          user_id: user!.id,
          log_date: vars.log_date,
          is_home: vars.is_home,
          completed_exercises: vars.completed_exercises,
        },
        { onConflict: 'user_id,log_date' },
      );
      if (error) throw error;

      if (vars.syncTaskCheck) {
        const { error: taskErr } = await sb.from('daily_task_checks').upsert(
          {
            user_id: user!.id,
            log_date: vars.log_date,
            task_name: vars.syncTaskCheck.taskName,
            done: vars.syncTaskCheck.done,
          },
          { onConflict: 'user_id,log_date,task_name' },
        );
        if (taskErr) throw taskErr;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gym_sessions', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['daily_task_checks', user?.id] });
    },
  });

  const saveWeightMutation = useMutation({
    mutationFn: async (vars: GymExerciseWeight) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        throw new Error('Bạn đang mất mạng. Không thể lưu mức tạ.');
      }
      const sb = requireSupabase();
      const { error } = await sb.from('gym_exercise_weights').upsert(
        {
          user_id: user!.id,
          exercise_name: vars.exercise_name,
          first_kg: vars.first_kg,
          last_kg: vars.last_kg,
          is_test: vars.is_test,
        },
        { onConflict: 'user_id,exercise_name' },
      );
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gym_exercise_weights', user?.id] });
    },
  });

  const deleteWeightMutation = useMutation({
    mutationFn: async (exerciseName: string) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        throw new Error('Bạn đang mất mạng. Không thể xóa mức tạ.');
      }
      const sb = requireSupabase();
      const { error } = await sb
        .from('gym_exercise_weights')
        .delete()
        .eq('user_id', user!.id)
        .eq('exercise_name', exerciseName);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gym_exercise_weights', user?.id] });
    },
  });

  const error =
    (saveBenchmarkMutation.isError && formatAppError(saveBenchmarkMutation.error)) ||
    (saveSessionMutation.isError && formatAppError(saveSessionMutation.error)) ||
    (saveWeightMutation.isError && formatAppError(saveWeightMutation.error)) ||
    (deleteWeightMutation.isError && formatAppError(deleteWeightMutation.error)) ||
    (benchmarksQuery.isError && formatAppError(benchmarksQuery.error)) ||
    (sessionsQuery.isError && formatAppError(sessionsQuery.error)) ||
    (weightsQuery.isError && formatAppError(weightsQuery.error)) ||
    null;

  return {
    benchmarks: benchmarksQuery.data ?? { r100: '', r1500: '', jump: '', pull: '' },
    sessions: sessionsQuery.data ?? {},
    exerciseWeights: weightsQuery.data ?? {},
    isLoading: benchmarksQuery.isLoading || sessionsQuery.isLoading || weightsQuery.isLoading,
    error,
    saveBenchmark: saveBenchmarkMutation.mutateAsync,
    saveSession: saveSessionMutation.mutateAsync,
    saveExerciseWeight: saveWeightMutation.mutateAsync,
    deleteExerciseWeight: deleteWeightMutation.mutateAsync,
    clearError: () => {
      saveBenchmarkMutation.reset();
      saveSessionMutation.reset();
      saveWeightMutation.reset();
      deleteWeightMutation.reset();
    },
  };
}
