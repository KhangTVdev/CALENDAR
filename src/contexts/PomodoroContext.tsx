import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from './AuthContext';
import { useTodayISOVN } from '../hooks/useClockVN';
import { todayISOVN, VN_TIMEZONE } from '../lib/date';
import { formatAppError } from '../lib/errors';
import { requireSupabase } from '../lib/supabase';

export type PomodoroMode = 'focus' | 'shortBreak' | 'longBreak';

export const POMODORO_SUBJECTS = [
  'Toán bấm giờ',
  'Nghị luận',
  'Đề tổng hợp',
  'Sửa lỗi sai',
] as const;

export const POMODORO_PRESETS: ReadonlyArray<{
  label: string;
  mins: number;
  mode: PomodoroMode;
}> = [
  { label: 'Tập trung · 25p', mins: 25, mode: 'focus' },
  { label: 'Chuyên sâu · 50p', mins: 50, mode: 'focus' },
  { label: 'Thi thử · 2 giờ 30', mins: 150, mode: 'focus' },
  { label: 'Nghỉ ngắn · 5p', mins: 5, mode: 'shortBreak' },
  { label: 'Nghỉ dài · 15p', mins: 15, mode: 'longBreak' },
];

export interface StudyLogEntry {
  id: string;
  log_date: string;
  subject: string;
  minutes: number;
  logged_at_time: string;
}

interface PersistedTimerState {
  totalSec: number;
  leftSec: number;
  endAt: number | null;
  mode: PomodoroMode;
  subject: string;
  lastFocusMin: number;
  autoBreak: boolean;
  updatedAt: number;
}

const DEFAULT_STATE: PersistedTimerState = {
  totalSec: 25 * 60,
  leftSec: 25 * 60,
  endAt: null,
  mode: 'focus',
  subject: 'Toán bấm giờ',
  lastFocusMin: 25,
  autoBreak: true,
  updatedAt: 0,
};

export function fmtMinutesVN(n: number): string {
  return n < 60
    ? `${n} phút`
    : `${Math.floor(n / 60)} giờ${n % 60 ? ` ${n % 60} phút` : ''}`;
}

export function fmtTimerClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${h ? `${h}:` : ''}${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

interface PomodoroContextValue {
  totalSec: number;
  leftSec: number;
  isRunning: boolean;
  endAt: number | null;
  mode: PomodoroMode;
  subject: string;
  lastFocusMin: number;
  autoBreak: boolean;
  statusText: string;
  todayLogs: StudyLogEntry[];
  todaySessionsCount: number;
  todayTotalMinutes: number;
  logsLoading: boolean;
  errorMsg: string | null;
  clearError: () => void;
  toggleStartPause: () => void;
  add5Minutes: () => void;
  resetTimer: () => void;
  finishSessionEarly: () => void;
  setPreset: (mins: number, mode?: PomodoroMode, nextSubject?: string) => void;
  setSubject: (subject: string) => void;
  setAutoBreak: (val: boolean) => void;
}

const PomodoroContext = createContext<PomodoroContextValue | null>(null);

function localKey(userId: string) {
  return `myflow_pomodoro_v2_${userId}`;
}

function readLocalTimer(userId: string): PersistedTimerState | null {
  try {
    const raw = localStorage.getItem(localKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedTimerState;
    if (!parsed || typeof parsed.totalSec !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeLocalTimer(userId: string, st: PersistedTimerState) {
  try {
    localStorage.setItem(localKey(userId), JSON.stringify(st));
  } catch {
    // ignore storage quota errors
  }
}

export function PomodoroProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [state, setState] = useState<PersistedTimerState>(() => {
    if (user?.id) {
      const local = readLocalTimer(user.id);
      if (local) {
        const leftSec = local.endAt
          ? Math.max(0, Math.ceil((local.endAt - Date.now()) / 1000))
          : local.leftSec;
        return { ...local, leftSec };
      }
    }
    return DEFAULT_STATE;
  });

  const [statusText, setStatusText] = useState<string>('Sẵn sàng bắt đầu');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const stateRef = useRef<PersistedTimerState>(state);
  stateRef.current = state;

  const audioCtxRef = useRef<AudioContext | null>(null);
  const completedEndAtRef = useRef<number | null>(null);
  const hydratedFromDbRef = useRef<string | null>(null);

  const todayIso = useTodayISOVN();

  const logsQuery = useQuery({
    queryKey: ['study_logs', user?.id, todayIso],
    enabled: Boolean(user?.id),
    queryFn: async (): Promise<StudyLogEntry[]> => {
      const sb = requireSupabase();
      const { data, error } = await sb
        .from('study_logs')
        .select('id, log_date, subject, minutes, logged_at_time')
        .eq('user_id', user!.id)
        .eq('log_date', todayIso)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return (data ?? []) as StudyLogEntry[];
    },
  });

  const recordLogMutation = useMutation({
    mutationFn: async (vars: { log_date: string; subject: string; minutes: number; logged_at_time: string }) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        throw new Error('Bạn đang mất mạng. Phiên học vừa rồi chưa lưu được lên Supabase.');
      }
      const sb = requireSupabase();
      const { data, error } = await sb
        .from('study_logs')
        .insert({
          user_id: user!.id,
          ...vars,
        })
        .select('id, log_date, subject, minutes, logged_at_time')
        .single();
      if (error) throw error;
      return data as StudyLogEntry;
    },
    onSuccess: (created) => {
      queryClient.setQueryData<StudyLogEntry[]>(
        ['study_logs', user?.id, todayIso],
        (old = []) => [...old, created],
      );
    },
    onError: (err) => {
      setErrorMsg(formatAppError(err, 'Không lưu được phiên học lên database.'));
    },
  });

  const persistRemoteState = useCallback(
    async (next: PersistedTimerState) => {
      if (!user?.id) return;
      writeLocalTimer(user.id, next);
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setErrorMsg('Đang mất mạng: trạng thái Pomodoro chỉ tạm lưu trên máy, sẽ cần mạng để đồng bộ Supabase.');
        return;
      }
      try {
        const sb = requireSupabase();
        const { error } = await sb.from('pomodoro_state').upsert(
          {
            user_id: user.id,
            total_sec: next.totalSec,
            left_sec: next.endAt ? null : next.leftSec,
            end_at: next.endAt ? new Date(next.endAt).toISOString() : null,
            mode: next.mode,
            subject: next.subject,
            last_focus_min: next.lastFocusMin,
            auto_break: next.autoBreak,
          },
          { onConflict: 'user_id' },
        );
        if (error) throw error;
      } catch (err) {
        setErrorMsg(formatAppError(err, 'Không đồng bộ được trạng thái Pomodoro lên Supabase.'));
      }
    },
    [user?.id],
  );

  const playChime = useCallback(() => {
    try {
      navigator.vibrate?.([300, 150, 300]);
      const ctx = audioCtxRef.current;
      if (!ctx) return;
      ctx.resume().catch(() => {});
      [0, 0.7, 1.4].forEach((delay) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const at = ctx.currentTime + delay;
        osc.frequency.value = 660;
        gain.gain.setValueAtTime(0.25, at);
        gain.gain.exponentialRampToValueAtTime(0.001, at + 0.6);
        osc.connect(gain).connect(ctx.destination);
        osc.start(at);
        osc.stop(at + 0.6);
      });
    } catch {
      // ignore audio errors
    }
  }, []);

  const recordStudyMinutes = useCallback(
    (minutes: number, subjectName: string) => {
      if (minutes <= 0 || !user?.id) return;
      const now = new Date();
      const timeStr = now.toLocaleTimeString('vi-VN', {
        timeZone: VN_TIMEZONE,
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
      recordLogMutation.mutate({
        log_date: todayISOVN(),
        subject: subjectName,
        minutes,
        logged_at_time: timeStr,
      });
    },
    [recordLogMutation, user?.id],
  );

  const applyAndPersist = useCallback(
    (next: PersistedTimerState) => {
      stateRef.current = next;
      setState(next);
      void persistRemoteState(next);
    },
    [persistRemoteState],
  );

  const handleNaturalComplete = useCallback(
    (snapshot: PersistedTimerState) => {
      if (snapshot.endAt && completedEndAtRef.current === snapshot.endAt) return;
      completedEndAtRef.current = snapshot.endAt;

      playChime();

      if (snapshot.mode === 'focus') {
        const studiedMins = Math.max(1, Math.round(snapshot.totalSec / 60));
        recordStudyMinutes(studiedMins, snapshot.subject);

        const nextCount = (logsQuery.data?.length ?? 0) + 1;
        if (snapshot.autoBreak) {
          const nextBreak = nextCount > 0 && nextCount % 4 === 0 ? 15 : 5;
          const nextMode: PomodoroMode = nextBreak === 15 ? 'longBreak' : 'shortBreak';
          const breakSec = nextBreak * 60;
          setStatusText(`Xong phiên tập trung! Chuyển sang nghỉ ${nextBreak} phút.`);
          applyAndPersist({
            ...snapshot,
            mode: nextMode,
            totalSec: breakSec,
            leftSec: breakSec,
            endAt: null,
            updatedAt: Date.now(),
          });
          return;
        }

        setStatusText('Hoàn thành phiên ôn bài!');
        applyAndPersist({
          ...snapshot,
          leftSec: 0,
          endAt: null,
          updatedAt: Date.now(),
        });
      } else {
        // Finished break -> return to the exact focus duration studied previously
        const focusSec = Math.max(1, snapshot.lastFocusMin) * 60;
        setStatusText(
          `Hết giờ nghỉ! Sẵn sàng cho phiên ${snapshot.lastFocusMin} phút tiếp theo.`,
        );
        applyAndPersist({
          ...snapshot,
          mode: 'focus',
          totalSec: focusSec,
          leftSec: focusSec,
          endAt: null,
          updatedAt: Date.now(),
        });
      }
    },
    [applyAndPersist, logsQuery.data?.length, playChime, recordStudyMinutes],
  );

  // Hydrate from Supabase pomodoro_state on login / user switch
  useEffect(() => {
    if (!user?.id || hydratedFromDbRef.current === user.id) return;
    hydratedFromDbRef.current = user.id;

    let cancelled = false;
    const local = readLocalTimer(user.id);

    const hydrate = async () => {
      try {
        const sb = requireSupabase();
        const { data, error } = await sb
          .from('pomodoro_state')
          .select('total_sec, left_sec, end_at, mode, subject, last_focus_min, auto_break, updated_at')
          .eq('user_id', user.id)
          .maybeSingle();

        if (cancelled) return;
        if (error) throw error;

        if (data) {
          const remoteUpdatedAt = Date.parse(data.updated_at);
          const localUpdatedAt = local?.updatedAt ?? 0;

          // Prefer whichever snapshot was updated most recently
          const chosen: PersistedTimerState =
            local && localUpdatedAt > remoteUpdatedAt
              ? local
              : {
                  totalSec: Number(data.total_sec) || 1500,
                  leftSec:
                    data.left_sec !== null && data.left_sec !== undefined
                      ? Number(data.left_sec)
                      : Number(data.total_sec) || 1500,
                  endAt: data.end_at ? Date.parse(data.end_at) : null,
                  mode: (data.mode as PomodoroMode) || 'focus',
                  subject: data.subject || 'Toán bấm giờ',
                  lastFocusMin: Number(data.last_focus_min) || 25,
                  autoBreak: Boolean(data.auto_break),
                  updatedAt: remoteUpdatedAt || Date.now(),
                };

          if (chosen.endAt) {
            if (chosen.endAt > Date.now()) {
              const left = Math.max(1, Math.ceil((chosen.endAt - Date.now()) / 1000));
              const endClock = new Date(chosen.endAt).toLocaleTimeString('vi-VN', {
                timeZone: VN_TIMEZONE,
                hour: '2-digit',
                minute: '2-digit',
              });
              setStatusText(
                `${
                  chosen.mode === 'focus' ? `Đang ôn: ${chosen.subject}` : 'Đang nghỉ giải lao'
                } · xong lúc ${endClock}`,
              );
              const next = { ...chosen, leftSec: left };
              stateRef.current = next;
              setState(next);
              writeLocalTimer(user.id, next);
            } else if (chosen.endAt > Date.now() - 43200000) {
              handleNaturalComplete(chosen);
            } else {
              const resetSt = { ...chosen, endAt: null, leftSec: chosen.totalSec };
              stateRef.current = resetSt;
              setState(resetSt);
            }
          } else {
            stateRef.current = chosen;
            setState(chosen);
            writeLocalTimer(user.id, chosen);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(formatAppError(err, 'Không tải được trạng thái Pomodoro từ Supabase.'));
        }
      }
    };

    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [handleNaturalComplete, user?.id]);

  // Countdown tick based on absolute endAt timestamp (immune to tab throttling/reloads)
  useEffect(() => {
    if (!state.endAt) return;
    const endAtMs = state.endAt;

    const tick = () => {
      const remaining = Math.max(0, Math.ceil((endAtMs - Date.now()) / 1000));
      if (remaining <= 0) {
        handleNaturalComplete(stateRef.current);
      } else {
        setState((prev) => (prev.leftSec === remaining ? prev : { ...prev, leftSec: remaining }));
      }
    };

    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [state.endAt, handleNaturalComplete]);

  const setPreset = useCallback(
    (mins: number, nextMode: PomodoroMode = 'focus', nextSubject?: string) => {
      setErrorMsg(null);
      const cur = stateRef.current;
      const currentLeft = cur.endAt
        ? Math.max(0, Math.ceil((cur.endAt - Date.now()) / 1000))
        : cur.leftSec;
      const elapsedSec = cur.totalSec - currentLeft;

      // Invariant: switching preset mid-focus session still records studied minutes (>= 60s)
      if (cur.mode === 'focus' && currentLeft > 0 && elapsedSec >= 60) {
        recordStudyMinutes(Math.round(elapsedSec / 60), cur.subject);
      }

      const clampedMins = Math.max(1, Math.min(300, mins));
      const nextTotalSec = clampedMins * 60;
      const nextLastFocusMin = nextMode === 'focus' ? clampedMins : cur.lastFocusMin;

      setStatusText(
        nextMode === 'focus'
          ? `Đã đặt ${fmtMinutesVN(clampedMins)} tập trung · Sẵn sàng`
          : `Đã đặt ${clampedMins} phút nghỉ ngơi · Sẵn sàng`,
      );

      applyAndPersist({
        ...cur,
        mode: nextMode,
        subject: nextSubject ?? cur.subject,
        totalSec: nextTotalSec,
        leftSec: nextTotalSec,
        endAt: null,
        lastFocusMin: nextLastFocusMin,
        updatedAt: Date.now(),
      });
    },
    [applyAndPersist, recordStudyMinutes],
  );

  const toggleStartPause = useCallback(() => {
    setErrorMsg(null);
    const cur = stateRef.current;
    if (cur.endAt) {
      const remaining = Math.max(0, Math.ceil((cur.endAt - Date.now()) / 1000));
      setStatusText('Đang tạm dừng');
      applyAndPersist({
        ...cur,
        leftSec: remaining,
        endAt: null,
        updatedAt: Date.now(),
      });
      return;
    }

    try {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtor) {
        audioCtxRef.current = audioCtxRef.current || new AudioCtor();
        audioCtxRef.current.resume().catch(() => {});
      }
    } catch {
      // ignore audio init error
    }

    const startLeft = cur.leftSec <= 0 ? cur.totalSec : cur.leftSec;
    const nextEndAt = Date.now() + startLeft * 1000;
    const endClock = new Date(nextEndAt).toLocaleTimeString('vi-VN', {
      timeZone: VN_TIMEZONE,
      hour: '2-digit',
      minute: '2-digit',
    });

    setStatusText(
      `${cur.mode === 'focus' ? `Đang ôn: ${cur.subject}` : 'Đang nghỉ giải lao'} · xong lúc ${endClock}`,
    );

    applyAndPersist({
      ...cur,
      leftSec: startLeft,
      endAt: nextEndAt,
      updatedAt: Date.now(),
    });
  }, [applyAndPersist]);

  const add5Minutes = useCallback(() => {
    setErrorMsg(null);
    const cur = stateRef.current;
    const nextTotalSec = cur.totalSec + 5 * 60;
    const nextLeftSec = cur.leftSec + 5 * 60;
    const nextEndAt = cur.endAt ? cur.endAt + 5 * 60 * 1000 : null;
    const nextLastFocus =
      cur.mode === 'focus' ? Math.round(nextTotalSec / 60) : cur.lastFocusMin;

    if (nextEndAt) {
      const endClock = new Date(nextEndAt).toLocaleTimeString('vi-VN', {
        timeZone: VN_TIMEZONE,
        hour: '2-digit',
        minute: '2-digit',
      });
      setStatusText(
        `${cur.mode === 'focus' ? `Đang ôn: ${cur.subject}` : 'Đang nghỉ giải lao'} · xong lúc ${endClock}`,
      );
    }

    applyAndPersist({
      ...cur,
      totalSec: nextTotalSec,
      leftSec: nextLeftSec,
      endAt: nextEndAt,
      lastFocusMin: nextLastFocus,
      updatedAt: Date.now(),
    });
  }, [applyAndPersist]);

  const resetTimer = useCallback(() => {
    setErrorMsg(null);
    const cur = stateRef.current;
    setStatusText('Sẵn sàng bắt đầu phiên Pomodoro');
    applyAndPersist({
      ...cur,
      leftSec: cur.totalSec,
      endAt: null,
      updatedAt: Date.now(),
    });
  }, [applyAndPersist]);

  const finishSessionEarly = useCallback(() => {
    setErrorMsg(null);
    const cur = stateRef.current;
    const currentLeft = cur.endAt
      ? Math.max(0, Math.ceil((cur.endAt - Date.now()) / 1000))
      : cur.leftSec;
    const elapsedSeconds = Math.max(0, cur.totalSec - currentLeft);
    const elapsedMin = Math.max(1, Math.round(elapsedSeconds / 60));

    if (cur.mode === 'focus') {
      if (elapsedSeconds > 0) {
        recordStudyMinutes(elapsedMin, cur.subject);
        setStatusText(`Đã ghi nhận ${elapsedMin} phút ôn bài`);
      } else {
        setStatusText('Chưa có thời gian ôn tập để ghi nhận');
      }
      applyAndPersist({
        ...cur,
        leftSec: cur.totalSec,
        endAt: null,
        updatedAt: Date.now(),
      });
    } else {
      // Ending break early -> return to the previous focus duration
      const focusSec = Math.max(1, cur.lastFocusMin) * 60;
      setStatusText(`Đã kết thúc giờ nghỉ · Sẵn sàng cho phiên ${cur.lastFocusMin} phút`);
      applyAndPersist({
        ...cur,
        mode: 'focus',
        totalSec: focusSec,
        leftSec: focusSec,
        endAt: null,
        updatedAt: Date.now(),
      });
    }
  }, [applyAndPersist, recordStudyMinutes]);

  const setSubject = useCallback(
    (subject: string) => {
      const cur = stateRef.current;
      applyAndPersist({
        ...cur,
        subject,
        updatedAt: Date.now(),
      });
    },
    [applyAndPersist],
  );

  const setAutoBreak = useCallback(
    (autoBreak: boolean) => {
      const cur = stateRef.current;
      applyAndPersist({
        ...cur,
        autoBreak,
        updatedAt: Date.now(),
      });
    },
    [applyAndPersist],
  );

  const todayLogs = logsQuery.data ?? [];
  const todaySessionsCount = todayLogs.length;
  const todayTotalMinutes = todayLogs.reduce((sum, x) => sum + (x.minutes || 0), 0);

  return (
    <PomodoroContext.Provider
      value={{
        totalSec: state.totalSec,
        leftSec: state.leftSec,
        isRunning: Boolean(state.endAt),
        endAt: state.endAt,
        mode: state.mode,
        subject: state.subject,
        lastFocusMin: state.lastFocusMin,
        autoBreak: state.autoBreak,
        statusText,
        todayLogs,
        todaySessionsCount,
        todayTotalMinutes,
        logsLoading: logsQuery.isLoading,
        errorMsg:
          errorMsg ||
          (logsQuery.isError ? formatAppError(logsQuery.error, 'Không tải được nhật ký học.') : null),
        clearError: () => setErrorMsg(null),
        toggleStartPause,
        add5Minutes,
        resetTimer,
        finishSessionEarly,
        setPreset,
        setSubject,
        setAutoBreak,
      }}
    >
      {children}
    </PomodoroContext.Provider>
  );
}

export function usePomodoro(): PomodoroContextValue {
  const ctx = useContext(PomodoroContext);
  if (!ctx) {
    throw new Error('usePomodoro phải được dùng bên trong PomodoroProvider');
  }
  return ctx;
}
