import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import { getDefaultWeeklySchedule, type WeeklyScheduleItem } from '../data/schedule';
import { todayISOVN } from '../lib/date';
import { formatAppError } from '../lib/errors';
import { requireSupabase } from '../lib/supabase';

function isMissingColumnError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = 'code' in err ? String((err as { code?: unknown }).code ?? '') : '';
  const message = 'message' in err ? String((err as { message?: unknown }).message ?? '') : '';
  return (
    code === '42703' ||
    code === 'PGRST204' ||
    message.toLowerCase().includes('custom_weekly_schedule')
  );
}

function extractScheduleFromLegacyBp(rawBp: unknown): WeeklyScheduleItem[] | null {
  if (!rawBp || typeof rawBp !== 'object' || Array.isArray(rawBp)) return null;
  const rec = rawBp as Record<string, unknown>;
  const list = rec.__weeklySchedule;
  return Array.isArray(list) && list.length > 0 ? (list as WeeklyScheduleItem[]) : null;
}

export function useWeeklySchedule() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['weekly_schedule', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async (): Promise<{ items: WeeklyScheduleItem[] | null; useLegacyBp: boolean }> => {
      const sb = requireSupabase();
      const { data, error } = await sb
        .from('user_settings')
        .select('custom_weekly_schedule, legacy_bp')
        .eq('user_id', user!.id)
        .maybeSingle();

      if (error) {
        if (isMissingColumnError(error)) {
          const { data: fallbackData, error: fbErr } = await sb
            .from('user_settings')
            .select('legacy_bp')
            .eq('user_id', user!.id)
            .maybeSingle();
          if (fbErr) throw fbErr;
          return {
            items: extractScheduleFromLegacyBp(fallbackData?.legacy_bp),
            useLegacyBp: true,
          };
        }
        throw error;
      }

      const raw = data?.custom_weekly_schedule;
      if (Array.isArray(raw) && raw.length > 0) {
        return { items: raw as WeeklyScheduleItem[], useLegacyBp: false };
      }
      return {
        items: extractScheduleFromLegacyBp(data?.legacy_bp),
        useLegacyBp: false,
      };
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (nextItems: WeeklyScheduleItem[] | null) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        throw new Error('Bạn đang mất mạng. Không thể lưu thời khóa biểu.');
      }
      const sb = requireSupabase();
      const today = todayISOVN();
      const useLegacyBp = query.data?.useLegacyBp ?? false;

      if (!useLegacyBp) {
        const { error } = await sb.from('user_settings').upsert(
          {
            user_id: user!.id,
            goal_from_date: today,
            gym_start_date: today,
            custom_weekly_schedule: nextItems,
          },
          { onConflict: 'user_id' },
        );
        if (!error) return nextItems;
        if (!isMissingColumnError(error)) throw error;
      }

      // Fallback using existing JSONB column legacy_bp (created in 0001_initial_schema.sql)
      const { data: curRow, error: readErr } = await sb
        .from('user_settings')
        .select('legacy_bp')
        .eq('user_id', user!.id)
        .maybeSingle();
      if (readErr) throw readErr;

      const curBp =
        curRow?.legacy_bp && typeof curRow.legacy_bp === 'object' && !Array.isArray(curRow.legacy_bp)
          ? { ...(curRow.legacy_bp as Record<string, unknown>) }
          : {};

      if (nextItems && nextItems.length > 0) {
        curBp.__weeklySchedule = nextItems;
      } else {
        delete curBp.__weeklySchedule;
      }

      const { error: fbSaveErr } = await sb.from('user_settings').upsert(
        {
          user_id: user!.id,
          goal_from_date: today,
          gym_start_date: today,
          legacy_bp: Object.keys(curBp).length > 0 ? curBp : null,
        },
        { onConflict: 'user_id' },
      );
      if (fbSaveErr) throw fbSaveErr;

      return nextItems;
    },
    onMutate: async (nextItems) => {
      const key = ['weekly_schedule', user?.id];
      await queryClient.cancelQueries({ queryKey: key });
      const prev = queryClient.getQueryData<{
        items: WeeklyScheduleItem[] | null;
        useLegacyBp: boolean;
      }>(key);
      queryClient.setQueryData(key, {
        items: nextItems,
        useLegacyBp: prev?.useLegacyBp ?? false,
      });
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(['weekly_schedule', user?.id], ctx.prev);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['weekly_schedule', user?.id] });
    },
  });

  const customSchedule = query.data?.items ?? null;
  const effectiveSchedule = customSchedule ?? getDefaultWeeklySchedule();
  const isCustomized = Boolean(customSchedule && customSchedule.length > 0);

  return {
    customSchedule,
    effectiveSchedule,
    isCustomized,
    isLoading: query.isLoading,
    loadError: query.isError ? formatAppError(query.error, 'Không tải được thời khóa biểu.') : null,
    saveSchedule: saveMutation.mutateAsync,
    resetSchedule: () => saveMutation.mutateAsync(null),
    isSaving: saveMutation.isPending,
    saveError: saveMutation.isError ? formatAppError(saveMutation.error) : null,
    clearSaveError: saveMutation.reset,
  };
}
