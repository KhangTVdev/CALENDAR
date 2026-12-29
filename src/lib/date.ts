export const VN_TIMEZONE = 'Asia/Ho_Chi_Minh';

const vnDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: VN_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function toISODateVN(date: Date = new Date()): string {
  return vnDateFormatter.format(date);
}

export function todayISOVN(): string {
  return toISODateVN(new Date());
}

const vnHourMinFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: VN_TIMEZONE,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

export function getMinutesNowVN(date: Date = new Date()): number {
  const parts = vnHourMinFormatter.formatToParts(date);
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  return (hour % 24) * 60 + minute;
}

export function parseISODateNoon(isoDate: string): Date {
  return new Date(`${isoDate}T12:00:00+07:00`);
}

export function formatVietnameseLongDate(isoDate: string): string {
  return parseISODateNoon(isoDate).toLocaleDateString('vi-VN', {
    timeZone: VN_TIMEZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatVietnameseShortDate(isoDate: string): string {
  return parseISODateNoon(isoDate).toLocaleDateString('vi-VN', {
    timeZone: VN_TIMEZONE,
  });
}

export function addDaysISO(isoDate: string, days: number): string {
  const dt = parseISODateNoon(isoDate);
  dt.setUTCDate(dt.getUTCDate() + days);
  return toISODateVN(dt);
}

export function getWeekdayIndexVN(isoDate: string): number {
  const dt = parseISODateNoon(isoDate);
  const short = new Intl.DateTimeFormat('en-US', {
    timeZone: VN_TIMEZONE,
    weekday: 'short',
  }).format(dt);
  const map: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return map[short] ?? 0;
}
