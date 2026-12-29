import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import { formatAppError } from '../lib/errors';
import { todayISOVN } from '../lib/date';
import { requireSupabase } from '../lib/supabase';

interface UserSettingsRow {
  user_id: string;
  age: number;
  sex: string;
  activity_level: number;
  goal_kg: number;
  goal_date: string;
  updated_at: string;
}

export function StepOneStatusPage({ sectionTitle }: { sectionTitle: string }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const settingsQuery = useQuery({
    queryKey: ['user_settings', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const sb = requireSupabase();
      const { data, error } = await sb
        .from('user_settings')
        .select('user_id, age, sex, activity_level, goal_kg, goal_date, updated_at')
        .eq('user_id', user!.id)
        .maybeSingle();
      if (error) throw error;
      return data as UserSettingsRow | null;
    },
  });

  const initSettingsMutation = useMutation({
    mutationFn: async () => {
      const sb = requireSupabase();
      const today = todayISOVN();
      const { data, error } = await sb
        .from('user_settings')
        .upsert(
          {
            user_id: user!.id,
            goal_from_date: today,
            gym_start_date: today,
          },
          { onConflict: 'user_id' },
        )
        .select('user_id, age, sex, activity_level, goal_kg, goal_date, updated_at')
        .single();
      if (error) throw error;
      return data as UserSettingsRow;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user_settings', user?.id] });
    },
  });

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-md">
          <div>
            <span className="font-label text-label-sm text-light-primary uppercase tracking-wider">
              Bước 1 / 5 · Schema, RLS &amp; Đăng nhập
            </span>
            <h2 className="font-headline text-headline-md text-light-on-surface mt-1">
              {sectionTitle}
            </h2>
          </div>
          <span className="px-gutter-md py-gutter-xs rounded-xs bg-success-container text-on-success-container font-label text-label-sm">
            Đã đăng nhập
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md font-body text-body-sm">
          <div className="p-gutter-md rounded-sm bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Tài khoản đang đăng nhập
            </span>
            <strong className="font-title text-title-sm text-light-on-surface break-all">
              {user?.email}
            </strong>
            <span className="font-mono text-mono-sm text-light-on-surface-variant break-all">
              user_id: {user?.id}
            </span>
          </div>

          <div className="p-gutter-md rounded-sm bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Ngày hiện tại (Asia/Ho_Chi_Minh)
            </span>
            <strong className="font-mono text-title-md text-light-primary">{todayISOVN()}</strong>
            <span className="text-light-on-surface-variant">
              Lưu thống nhất dạng YYYY-MM-DD trong Postgres.
            </span>
          </div>
        </div>

        <div className="p-gutter-md rounded-sm bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div>
              <strong className="font-title text-title-sm text-light-on-surface">
                Kiểm tra kết nối Postgres &amp; RLS (`user_settings`)
              </strong>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Bấm nút bên cạnh để đọc/ghi thử dòng cài đặt thuộc riêng `user_id` của bạn.
              </p>
            </div>
            <button
              type="button"
              onClick={() => initSettingsMutation.mutate()}
              disabled={initSettingsMutation.isPending}
              className="px-gutter-md py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-sm disabled:opacity-60"
            >
              {initSettingsMutation.isPending ? 'Đang kiểm tra...' : 'Kiểm tra ghi & đọc RLS'}
            </button>
          </div>

          {settingsQuery.isLoading && (
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Đang kiểm tra kết nối Supabase...
            </p>
          )}

          {settingsQuery.isError && (
            <div
              role="alert"
              className="p-gutter-sm rounded-xs bg-light-secondary-container text-light-on-secondary-container font-body text-body-sm"
            >
              Lỗi đọc database: {formatAppError(settingsQuery.error)}
            </div>
          )}

          {initSettingsMutation.isError && (
            <div
              role="alert"
              className="p-gutter-sm rounded-xs bg-light-secondary-container text-light-on-secondary-container font-body text-body-sm"
            >
              Lỗi ghi database: {formatAppError(initSettingsMutation.error)}
            </div>
          )}

          {settingsQuery.data && (
            <div className="p-gutter-sm rounded-xs bg-success-container text-on-success-container font-body text-body-sm">
              Kết nối Postgres &amp; RLS thành công! Dòng `user_settings` đã tồn tại (mục tiêu:{' '}
              {settingsQuery.data.goal_kg} kg đến {settingsQuery.data.goal_date}).
            </div>
          )}

          {!settingsQuery.isLoading && !settingsQuery.isError && !settingsQuery.data && (
            <div className="p-gutter-sm rounded-xs bg-warning-container text-on-warning-container font-body text-body-sm">
              Bảng `user_settings` đã sẵn sàng nhưng chưa có dòng nào cho tài khoản này. Hãy bấm
              &ldquo;Kiểm tra ghi &amp; đọc RLS&rdquo; để khởi tạo và xác nhận ghi dữ liệu thành
              công.
            </div>
          )}
        </div>

        <p className="font-body text-body-sm text-light-on-surface-variant">
          Các tính năng chi tiết (Lịch &amp; việc hằng ngày, Cân nặng/Dinh dưỡng/Gym/Sơ tuyển,
          Ảnh/File/Link/Ghi chú, Pomodoro &amp; Nhập JSON cũ &amp; PWA) sẽ được lắp vào từng
          bước tiếp theo sau khi bạn xác nhận Bước 1 chạy ổn định.
        </p>
      </div>
    </div>
  );
}
