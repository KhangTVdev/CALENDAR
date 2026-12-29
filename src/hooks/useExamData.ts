import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import { formatAppError } from '../lib/errors';
import { requireSupabase } from '../lib/supabase';

export function useExamData() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['exam_checks', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async (): Promise<Record<string, boolean>> => {
      const sb = requireSupabase();
      const { data, error } = await sb
        .from('exam_checks')
        .select('check_key, done')
        .eq('user_id', user!.id);
      if (error) throw error;
      const map: Record<string, boolean> = {};
      for (const row of data ?? []) {
        map[row.check_key] = Boolean(row.done);
      }
      return map;
    },
  });

  const toggleMutation = useMutation({
    mutationFn: async (vars: { checkKey: string; done: boolean }) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        throw new Error('Bạn đang mất mạng. Không thể lưu checklist sơ tuyển.');
      }
      const sb = requireSupabase();
      const { error } = await sb.from('exam_checks').upsert(
        {
          user_id: user!.id,
          check_key: vars.checkKey,
          done: vars.done,
        },
        { onConflict: 'user_id,check_key' },
      );
      if (error) throw error;
    },
    onMutate: async (vars) => {
      const key = ['exam_checks', user?.id];
      await queryClient.cancelQueries({ queryKey: key });
      const prev = queryClient.getQueryData<Record<string, boolean>>(key);
      queryClient.setQueryData<Record<string, boolean>>(key, (old = {}) => ({
        ...old,
        [vars.checkKey]: vars.done,
      }));
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(['exam_checks', user?.id], ctx.prev);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['exam_checks', user?.id] });
    },
  });

  return {
    checks: query.data ?? {},
    isLoading: query.isLoading,
    error:
      (toggleMutation.isError && formatAppError(toggleMutation.error)) ||
      (query.isError && formatAppError(query.error)) ||
      null,
    toggleExamCheck: toggleMutation.mutateAsync,
    clearError: toggleMutation.reset,
  };
}
