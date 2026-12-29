import { useEffect, useState } from 'react';
import { getMinutesNowVN, toISODateVN, VN_TIMEZONE } from '../lib/date';

const timeFormatter = new Intl.DateTimeFormat('vi-VN', {
  timeZone: VN_TIMEZONE,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

export function useRealtimeClockVN(tickMs = 1000) {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const sync = () => setNow(new Date());
    const id = window.setInterval(sync, tickMs);
    const onVisible = () => {
      if (!document.hidden) sync();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', sync);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', sync);
    };
  }, [tickMs]);

  return {
    now,
    todayIso: toISODateVN(now),
    nowMinutes: getMinutesNowVN(now),
    timeText: timeFormatter.format(now),
  };
}

/**
 * Re-renders whenever the Asia/Ho_Chi_Minh calendar date changes (e.g. at 00:00 or when waking tab).
 */
export function useTodayISOVN(): string {
  const [todayIso, setTodayIso] = useState<string>(() => toISODateVN(new Date()));

  useEffect(() => {
    const checkDate = () => {
      const next = toISODateVN(new Date());
      setTodayIso((prev) => (prev === next ? prev : next));
    };

    const id = window.setInterval(checkDate, 15000);
    const onVisible = () => {
      if (!document.hidden) checkDate();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', checkDate);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', checkDate);
    };
  }, []);

  return todayIso;
}
