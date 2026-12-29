import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import { todayISOVN } from '../lib/date';
import { formatAppError } from '../lib/errors';
import { requireSupabase } from '../lib/supabase';

export interface WeightRow {
  id?: string;
  log_date: string;
  kg: number;
}

export function useWeightData() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['weight_logs', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async (): Promise<WeightRow[]> => {
      const sb = requireSupabase();
      const { data, error } = await sb
        .from('weight_logs')
        .select('id, log_date, kg')
        .eq('user_id', user!.id)
        .order('log_date', { ascending: true });
      if (error) throw error;
      return (data ?? []).map((r) => ({
        id: r.id,
        log_date: r.log_date,
        kg: Number(r.kg),
      }));
    },
  });

  const upsertMutation = useMutation({
    mutationFn: async (vars: { log_date: string; kg: number }) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        throw new Error('Bạn đang mất mạng. Không thể lưu cân nặng.');
      }
      const sb = requireSupabase();
      const { error } = await sb.from('weight_logs').upsert(
        {
          user_id: user!.id,
          log_date: vars.log_date,
          kg: vars.kg,
        },
        { onConflict: 'user_id,log_date' },
      );
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['weight_logs', user?.id] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (logDate: string) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        throw new Error('Bạn đang mất mạng. Không thể xóa cân nặng.');
      }
      const sb = requireSupabase();
      const { error } = await sb
        .from('weight_logs')
        .delete()
        .eq('user_id', user!.id)
        .eq('log_date', logDate);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['weight_logs', user?.id] });
    },
  });

  const dbWeights = query.data ?? [];
  const effectiveWeights: WeightRow[] =
    dbWeights.length > 0 ? dbWeights : [{ log_date: todayISOVN(), kg: 90 }];
  const currentWeight = effectiveWeights[effectiveWeights.length - 1];
  const startWeight = effectiveWeights[0].kg;

  return {
    dbWeights,
    effectiveWeights,
    currentWeight,
    startWeight,
    isLoading: query.isLoading,
    loadError: query.isError ? formatAppError(query.error, 'Không tải được dữ liệu cân nặng.') : null,
    upsertWeight: upsertMutation.mutateAsync,
    deleteWeight: deleteMutation.mutateAsync,
    isSaving: upsertMutation.isPending || deleteMutation.isPending,
    saveError:
      upsertMutation.isError
        ? formatAppError(upsertMutation.error)
        : deleteMutation.isError
          ? formatAppError(deleteMutation.error)
          : null,
    clearSaveError: () => {
      upsertMutation.reset();
      deleteMutation.reset();
    },
  };
}
