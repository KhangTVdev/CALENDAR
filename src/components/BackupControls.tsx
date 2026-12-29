import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import {
  exportMyFlowBackup,
  importMyFlowBackup,
  type ImportSummary,
  type MyFlowBackupPayload,
} from '../lib/backup';
import { todayISOVN } from '../lib/date';
import { formatAppError } from '../lib/errors';
import { requireSupabase } from '../lib/supabase';

export function BackupControls() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [busyMode, setBusyMode] = useState<'export' | 'import' | null>(null);
  const [progressText, setProgressText] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [summary, setSummary] = useState<ImportSummary | null>(null);

  const handleExport = async () => {
    if (!user?.id) return;
    setBusyMode('export');
    setProgressText('Đang chuẩn bị tệp sao lưu...');
    setErrorMsg(null);
    setSummary(null);

    try {
      const sb = requireSupabase();
      const payload = await exportMyFlowBackup(sb, user.id, setProgressText);
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `myflow-backup-${todayISOVN()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setProgressText(null);
    } catch (err) {
      setErrorMsg(formatAppError(err, 'Không thể xuất tệp sao lưu.'));
      setProgressText(null);
    } finally {
      setBusyMode(null);
    }
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file || !user?.id) return;
    setErrorMsg(null);
    setSummary(null);

    try {
      const text = await file.text();
      const payload = JSON.parse(text) as MyFlowBackupPayload;
      if (
        !payload ||
        payload.app !== 'MyFlow' ||
        !payload.data ||
        typeof payload.data !== 'object' ||
        Array.isArray(payload.data)
      ) {
        throw new Error('Tệp không đúng định dạng sao lưu MyFlow.');
      }

      if (
        !window.confirm(
          'Khôi phục / nhập dữ liệu từ tệp JSON này lên tài khoản Supabase của bạn? (Nhập lại lần nữa sẽ không tạo dữ liệu trùng). Tiếp tục?',
        )
      ) {
        return;
      }

      setBusyMode('import');
      setProgressText('Đang nhập dữ liệu...');
      const sb = requireSupabase();
      const res = await importMyFlowBackup(sb, user.id, payload, setProgressText);
      setSummary(res);
      setProgressText(null);
      await queryClient.invalidateQueries();
    } catch (err) {
      setErrorMsg(formatAppError(err, 'Không thể đọc hoặc nhập tệp sao lưu.'));
      setProgressText(null);
    } finally {
      setBusyMode(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const showModal = Boolean(progressText || errorMsg || summary);

  return (
    <>
      <button
        type="button"
        onClick={handleExport}
        disabled={busyMode !== null}
        title="Sao lưu dữ liệu ra tệp JSON"
        className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-low hover:bg-light-primary-soft text-light-primary border border-light-outline-variant font-label text-label-sm transition-colors duration-state-change disabled:opacity-60"
      >
        <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
          download
        </span>
        <span>{busyMode === 'export' ? 'Đang sao lưu...' : 'Sao lưu'}</span>
      </button>

      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        disabled={busyMode !== null}
        title="Khôi phục hoặc nhập dữ liệu từ tệp JSON cũ"
        className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-low hover:bg-light-primary-soft text-light-primary border border-light-outline-variant font-label text-label-sm transition-colors duration-state-change disabled:opacity-60"
      >
        <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
          upload
        </span>
        <span>{busyMode === 'import' ? 'Đang nhập...' : 'Khôi phục'}</span>
      </button>

      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => handleImportFile(e.target.files?.[0])}
      />

      {showModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Sao lưu và Khôi phục"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-gutter-lg"
        >
          <div className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl shadow-xl flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <strong className="font-title text-title-md text-light-on-surface">
                Sao lưu &amp; Khôi phục
              </strong>
              {busyMode === null && (
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setSummary(null);
                    setProgressText(null);
                  }}
                  className="px-gutter-sm py-1 rounded-xs border border-light-outline-variant text-label-sm"
                >
                  Đóng ×
                </button>
              )}
            </div>

            {progressText && (
              <p className="font-body text-body-sm text-light-primary">{progressText}</p>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="p-gutter-md rounded-sm bg-light-secondary-container text-light-on-secondary-container font-body text-body-sm"
              >
                {errorMsg}
              </div>
            )}

            {summary && (
              <div className="flex flex-col gap-gutter-sm font-body text-body-sm">
                <div className="p-gutter-md rounded-sm bg-success-container text-on-success-container">
                  Đã khôi phục dữ liệu lên Supabase thành công!
                </div>
                <ul className="list-disc pl-5 flex flex-col gap-0.5 text-light-on-surface">
                  <li>Cân nặng: {summary.weights} mốc</li>
                  <li>Việc làm hằng ngày: {summary.taskChecks} mục · Thói quen: {summary.habitChecks} mục</li>
                  <li>Thực đơn: {summary.meals} bữa · Nước uống: {summary.waterDays} ngày</li>
                  <li>Gym: {summary.gymSessions} buổi · Mức tạ: {summary.gymWeights} bài</li>
                  <li>
                    Link: thêm {summary.linksAdded} (cập nhật/bỏ qua trùng {summary.linksSkippedOrUpdated})
                  </li>
                  <li>
                    File: tải lên {summary.filesUploaded} (bỏ qua trùng {summary.filesSkipped})
                  </li>
                  <li>
                    Ảnh: tải lên {summary.photosUploaded} (bỏ qua trùng {summary.photosSkipped})
                  </li>
                  <li>
                    Pomodoro: thêm {summary.studyLogsAdded} phiên (bỏ qua trùng {summary.studyLogsSkipped})
                  </li>
                </ul>
                {summary.warnings.length > 0 && (
                  <div className="p-gutter-sm rounded-xs bg-warning-container text-on-warning-container">
                    {summary.warnings.map((w) => (
                      <p key={w}>{w}</p>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
