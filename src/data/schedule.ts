import { getWeekdayIndexVN } from '../lib/date';

export type TaskType = 'gym' | 'study' | 'zoom' | 'work' | 'personal';

export interface ScheduleTask {
  time: string;
  name: string;
  type: TaskType;
  kcal?: number;
}

export interface WeeklyScheduleItem extends ScheduleTask {
  id: string;
  day: number; // 0 = CN, 1 = T2, ..., 6 = T7
}

export interface WeekEventDetail {
  summary: string;
  bullets: string[];
  actionLabel?: string;
  actionRoute?: string;
  timerMins?: number;
  timerSubject?: string;
}

export const EVENT_STYLE: Record<TaskType, string> = {
  gym: 'bg-emerald-100 text-emerald-950 border-l-4 border-l-emerald-600 font-semibold',
  study: 'bg-sky-100 text-sky-950 border-l-4 border-l-sky-600 font-semibold',
  zoom: 'bg-rose-100 text-rose-950 border-l-4 border-l-rose-600 font-semibold',
  work: 'bg-slate-200/85 text-slate-800 border-l-4 border-l-slate-500',
  personal: 'bg-amber-100 text-amber-950 border-l-4 border-l-amber-500',
};

export const EVENT_STYLE_BY_NAME: Record<string, string> = {
  'Thức dậy, vệ sinh cá nhân':
    'bg-amber-100 text-amber-950 border-l-4 border-l-amber-400',
  'Toán sáng 25 phút':
    'bg-sky-100 text-sky-950 border-l-4 border-l-sky-500 font-semibold',
  'Đi làm':
    'bg-slate-200/85 text-slate-800 border-l-4 border-l-slate-500',
  'Gym buổi A':
    'bg-emerald-100 text-emerald-950 border-l-4 border-l-emerald-600 font-semibold',
  'Gym buổi B':
    'bg-teal-100 text-teal-950 border-l-4 border-l-teal-600 font-semibold',
  'Gym buổi C':
    'bg-cyan-100 text-cyan-950 border-l-4 border-l-cyan-600 font-semibold',
  'Viết bài nghị luận':
    'bg-violet-100 text-violet-950 border-l-4 border-l-violet-600 font-semibold',
  'Làm đề Toán bấm giờ':
    'bg-indigo-100 text-indigo-950 border-l-4 border-l-indigo-600 font-semibold',
  'Luyện đề tổng hợp':
    'bg-blue-100 text-blue-950 border-l-4 border-l-blue-700 font-semibold',
  'Sửa đề, ghi sổ lỗi sai':
    'bg-orange-100 text-orange-950 border-l-4 border-l-orange-500 font-semibold',
  'Zoom Nghị luận':
    'bg-fuchsia-100 text-fuchsia-950 border-l-4 border-l-fuchsia-600 font-semibold',
  'Zoom Toán':
    'bg-rose-100 text-rose-950 border-l-4 border-l-rose-600 font-semibold',
  'Tắm, ăn tối, chuẩn bị đồ':
    'bg-lime-100 text-lime-950 border-l-4 border-l-lime-600',
  'Ăn tối sau tập':
    'bg-lime-100 text-lime-950 border-l-4 border-l-lime-600',
  'Nghỉ ngơi tự do':
    'bg-green-100 text-green-950 border-l-4 border-l-green-500',
  'Lên kế hoạch tuần mới':
    'bg-yellow-100 text-yellow-950 border-l-4 border-l-yellow-500',
  'Hẹn hò người yêu':
    'bg-pink-100 text-pink-950 border-l-4 border-l-pink-500',
  'Nhắn tin / dành thời gian cho người yêu':
    'bg-pink-100 text-pink-950 border-l-4 border-l-pink-500',
  'Tắt màn hình, thư giãn':
    'bg-purple-100 text-purple-950 border-l-4 border-l-purple-500',
  'Đi ngủ':
    'bg-slate-800 text-slate-100 border-l-4 border-l-indigo-400',
};

export function getEventStyle(task: Pick<ScheduleTask, 'name' | 'type'>): string {
  return EVENT_STYLE_BY_NAME[task.name] ?? EVENT_STYLE[task.type] ?? EVENT_STYLE.work;
}

export const WEEK_BANDS: ReadonlyArray<readonly [string, string, string]> = [
  ['Sáng sớm', '00:00', '08:00'],
  ['Ban ngày', '08:00', '14:00'],
  ['Chiều', '14:00', '18:00'],
  ['Tối', '18:00', '21:30'],
  ['Cuối ngày', '21:30', '24:00'],
];

export const WEEK_DAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;
export const SHORT_DAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'] as const;

export const HABIT_ITEMS = [
  { key: 'water', label: 'Uống đủ 2–2,5 lít nước' },
  { key: 'protein', label: 'Đạt khoảng 130 g đạm' },
  { key: 'meals', label: 'Ăn đủ 3 bữa, không nhịn bữa' },
  { key: 'soda', label: 'Hạn chế nước ngọt/trà sữa' },
  { key: 'sleep', label: 'Lên giường trước 22h45' },
] as const;

export type HabitKey = (typeof HABIT_ITEMS)[number]['key'];

export function tasksFor(
  isoDate: string,
  customSchedule?: WeeklyScheduleItem[] | null,
): ScheduleTask[] {
  const w = getWeekdayIndexVN(isoDate);
  if (customSchedule && customSchedule.length > 0) {
    return customSchedule
      .filter((item) => item.day === w)
      .map(({ time, name, type, kcal }) =>
        kcal !== undefined ? { time, name, type, kcal } : { time, name, type },
      );
  }
  const arr: ScheduleTask[] = [];
  const add = (days: number[], time: string, name: string, type: TaskType, kcal?: number) => {
    if (days.includes(w)) {
      arr.push(kcal !== undefined ? { time, name, type, kcal } : { time, name, type });
    }
  };
  const all = [0, 1, 2, 3, 4, 5, 6];
  add(all, '06:30', 'Thức dậy, vệ sinh cá nhân', 'personal');
  add([1, 3, 5], '06:45–07:10', 'Toán sáng 25 phút', 'study');
  add([1, 2, 3, 4, 5], '08:00–18:30', 'Đi làm', 'work');
  add([6], '07:00–08:40', 'Gym buổi C', 'gym', 500);
  add([0], '08:00–12:00', 'Nghỉ ngơi tự do', 'personal');
  add(
    [0, 6],
    w ? '14:00–17:00' : '14:00–16:00',
    w ? 'Luyện đề tổng hợp' : 'Sửa đề, ghi sổ lỗi sai',
    'study',
  );
  add([0], '16:00–16:20', 'Lên kế hoạch tuần mới', 'personal');
  add([6], '18:00–22:00', 'Hẹn hò người yêu', 'personal');
  add([1, 3, 5], '18:45–19:30', 'Tắm, ăn tối, chuẩn bị đồ', 'personal');
  add([2], '19:30–20:45', 'Gym buổi A', 'gym', 420);
  add([4], '19:30–20:45', 'Gym buổi B', 'gym', 430);
  add([3], '19:45–20:50', 'Viết bài nghị luận', 'study');
  add([5], '19:45–21:20', 'Làm đề Toán bấm giờ', 'study');
  add([1], '20:00–21:30', 'Zoom Nghị luận', 'zoom');
  add([0], '20:00–21:30', 'Zoom Toán', 'zoom');
  add([2, 4], '21:00–21:30', 'Ăn tối sau tập', 'personal');
  add([0, 1, 2, 4, 5], '21:45–22:15', 'Nhắn tin / dành thời gian cho người yêu', 'personal');
  add([3], '21:00–22:15', 'Nhắn tin / dành thời gian cho người yêu', 'personal');
  add(all, '22:15', 'Tắt màn hình, thư giãn', 'personal');
  add(all, '22:45', 'Đi ngủ', 'personal');
  return arr.sort((a, b) => a.time.localeCompare(b.time));
}

// Fixed Mon-Sun sample dates matching 2026-01-05 (Mon) .. 2026-01-11 (Sun)
const DEFAULT_SAMPLE_DATES: ReadonlyArray<readonly [number, string]> = [
  [1, '2026-01-05'],
  [2, '2026-01-06'],
  [3, '2026-01-07'],
  [4, '2026-01-08'],
  [5, '2026-01-09'],
  [6, '2026-01-10'],
  [0, '2026-01-11'],
];

export function getDefaultWeeklySchedule(): WeeklyScheduleItem[] {
  const result: WeeklyScheduleItem[] = [];
  for (const [day, iso] of DEFAULT_SAMPLE_DATES) {
    const list = tasksFor(iso);
    list.forEach((task, idx) => {
      result.push({
        id: `${day}-${idx}-${task.name}`,
        day,
        ...task,
      });
    });
  }
  return result;
}

function parseMinutes(hhmm: string): number | null {
  const m = hhmm.match(/^(\d{2}):(\d{2})$/);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

function formatMinutes(total: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, total));
  const hh = String(Math.floor(clamped / 60)).padStart(2, '0');
  const mm = String(clamped % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function getBandForTime(time: string): string {
  const band = WEEK_BANDS.find(([, from, to]) => time >= from && time < to);
  return band ? band[0] : WEEK_BANDS[0][0];
}

export function eventMatchesBand(
  task: Pick<ScheduleTask, 'time' | 'type'>,
  bandFrom: string,
  bandTo: string,
): { matches: boolean; isContinuation: boolean } {
  const p = parseTimeRange(task.time);
  const bFrom = parseMinutes(bandFrom);
  const bTo = parseMinutes(bandTo);
  if (!p || bFrom === null || bTo === null) {
    return { matches: task.time >= bandFrom && task.time < bandTo, isContinuation: false };
  }
  const startsInBand = p.start >= bFrom && p.start < bTo;
  if (startsInBand) {
    return { matches: true, isContinuation: false };
  }
  if (task.type === 'work' && p.hasRange && p.end !== null && p.end > p.start) {
    const overlap = Math.min(p.end, bTo) - Math.max(p.start, bFrom);
    if (overlap >= 45) {
      return { matches: true, isContinuation: true };
    }
  }
  return { matches: false, isContinuation: false };
}

export interface ParsedTimeRange {
  start: number;
  end: number | null;
  duration: number;
  hasRange: boolean;
}

export function parseTimeRange(time: string): ParsedTimeRange | null {
  const parts = time.split(/[–-]/).map((s) => s.trim());
  const start = parseMinutes(parts[0] ?? '');
  if (start === null) return null;
  if (parts.length >= 2) {
    const end = parseMinutes(parts[1] ?? '');
    if (end !== null && end >= start) {
      return { start, end, duration: end - start, hasRange: true };
    }
  }
  return { start, end: null, duration: 0, hasRange: false };
}

export function formatTimeRange(startMin: number, duration: number, hasRange: boolean): string {
  const startStr = formatMinutes(startMin);
  if (!hasRange) return startStr;
  return `${startStr}–${formatMinutes(startMin + duration)}`;
}

export function shiftTimeToBand(currentTime: string, targetBandLabel: string): string {
  if (getBandForTime(currentTime) === targetBandLabel) return currentTime;
  const bandDefaults: Record<string, string> = {
    'Sáng sớm': '06:45',
    'Ban ngày': '09:00',
    'Chiều': '14:00',
    'Tối': '19:30',
    'Cuối ngày': '21:45',
  };
  const newStartStr = bandDefaults[targetBandLabel] ?? '09:00';
  const parsed = parseTimeRange(currentTime);
  const targetStartMin = parseMinutes(newStartStr);
  if (parsed && parsed.hasRange && targetStartMin !== null && parsed.duration > 0) {
    return formatTimeRange(targetStartMin, parsed.duration, true);
  }
  return newStartStr;
}

/**
 * Place an item moved into a (day, band) cell after existing items in that cell when possible.
 */
export function pickTimeInBandCell(
  draggedTime: string,
  cellItems: WeeklyScheduleItem[],
  targetBandLabel: string,
): string {
  if (cellItems.length === 0) {
    return shiftTimeToBand(draggedTime, targetBandLabel);
  }
  const band = WEEK_BANDS.find(([lbl]) => lbl === targetBandLabel);
  const bandEndMin = band ? parseMinutes(band[2]) ?? 24 * 60 : 24 * 60;
  let maxEnd = -1;
  for (const item of cellItems) {
    const p = parseTimeRange(item.time);
    if (!p) continue;
    const itemEnd = p.end ?? p.start;
    if (itemEnd > maxEnd) maxEnd = itemEnd;
  }
  if (maxEnd >= 0) {
    const candidateStart = maxEnd + 15;
    if (candidateStart < bandEndMin) {
      const draggedParsed = parseTimeRange(draggedTime);
      if (draggedParsed && draggedParsed.hasRange && draggedParsed.duration > 0) {
        return formatTimeRange(candidateStart, draggedParsed.duration, true);
      }
      return formatMinutes(candidateStart);
    }
  }
  return shiftTimeToBand(draggedTime, targetBandLabel);
}

/**
 * Recalculate times for items within [minIdx..maxIdx] of a single day after reordering,
 * preserving each item's own duration and the original gaps/outer window [start(minIdx)..end(maxIdx)].
 */
export function reorderDayAndRecalculateTimes(
  dayItems: WeeklyScheduleItem[],
  fromIdx: number,
  toIdx: number,
  recalcTime: boolean,
): WeeklyScheduleItem[] {
  if (
    fromIdx < 0 ||
    toIdx < 0 ||
    fromIdx >= dayItems.length ||
    toIdx >= dayItems.length ||
    fromIdx === toIdx
  ) {
    return dayItems;
  }

  const next = [...dayItems];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);

  if (!recalcTime) {
    return next;
  }

  const minIdx = Math.min(fromIdx, toIdx);
  const maxIdx = Math.max(fromIdx, toIdx);

  const origParsed = dayItems.slice(minIdx, maxIdx + 1).map((item) => parseTimeRange(item.time));
  if (origParsed.some((p) => p === null)) {
    return next;
  }

  const parsedSlice = origParsed as ParsedTimeRange[];
  const gaps: number[] = [];
  for (let i = 0; i < parsedSlice.length - 1; i++) {
    const prevEnd = parsedSlice[i].end ?? parsedSlice[i].start;
    gaps.push(Math.max(0, parsedSlice[i + 1].start - prevEnd));
  }

  let cursor = parsedSlice[0].start;
  for (let offset = 0; offset <= maxIdx - minIdx; offset++) {
    const idx = minIdx + offset;
    const item = next[idx];
    const p = parseTimeRange(item.time);
    if (!p) break;
    const newTime = formatTimeRange(cursor, p.duration, p.hasRange);
    next[idx] = { ...item, time: newTime };
    const newEnd = cursor + (p.hasRange ? p.duration : 0);
    if (offset < gaps.length) {
      cursor = newEnd + gaps[offset];
    }
  }

  return next;
}

export interface TaskTimeWindowStatus {
  activeTaskKeys: Set<string>; // `${time}::${name}`
  nextTaskKey: string | null;
  activeTask: ScheduleTask | null;
  nextTask: ScheduleTask | null;
}

export function taskUniqueKey(t: Pick<ScheduleTask, 'time' | 'name'>): string {
  return `${t.time}::${t.name}`;
}

/**
 * Determine which tasks in a day's list match the current Asia/Ho_Chi_Minh minute (0..1439).
 * - Range tasks ("HH:MM–HH:MM"): active when start <= nowMinutes < end.
 * - Point tasks ("HH:MM"): active from start until min(nextTaskStart, start + 30) (or end of day if last).
 */
export function evaluateDayScheduleAt(
  tasks: ScheduleTask[],
  nowMinutes: number,
): TaskTimeWindowStatus {
  const parsed = tasks.map((t) => ({ task: t, p: parseTimeRange(t.time) }));
  const sortedStarts = parsed
    .map((x) => x.p?.start ?? null)
    .filter((s): s is number => s !== null)
    .sort((a, b) => a - b);

  const activeTaskKeys = new Set<string>();
  let activeTask: ScheduleTask | null = null;
  let nextTask: ScheduleTask | null = null;
  let nextTaskStart = Infinity;

  for (const { task, p } of parsed) {
    if (!p) continue;
    let isActive = false;

    if (p.hasRange && p.end !== null && p.end > p.start) {
      isActive = nowMinutes >= p.start && nowMinutes < p.end;
    } else {
      const followingStart = sortedStarts.find((s) => s > p.start);
      const windowEnd =
        followingStart !== undefined ? Math.min(followingStart, p.start + 30) : 24 * 60;
      isActive = nowMinutes >= p.start && nowMinutes < windowEnd;
    }

    if (isActive) {
      activeTaskKeys.add(taskUniqueKey(task));
      if (!activeTask) activeTask = task;
    } else if (p.start > nowMinutes && p.start < nextTaskStart) {
      nextTaskStart = p.start;
      nextTask = task;
    }
  }

  return {
    activeTaskKeys,
    nextTaskKey: !activeTask && nextTask ? taskUniqueKey(nextTask) : null,
    activeTask,
    nextTask,
  };
}

export const WEEK_EVENT_DETAILS: Record<string, WeekEventDetail> = {
  'Toán sáng 25 phút': {
    summary: '1 phiên ngắn trước giờ làm, giữ nhịp cho phần 70 điểm.',
    bullets: ['Làm 10–15 câu hoặc ôn công thức', 'Câu sai để dành Chủ nhật sửa'],
    timerMins: 25,
    timerSubject: 'Toán bấm giờ',
  },
  'Tắm, ăn tối, chuẩn bị đồ': {
    summary: 'Ăn và nghỉ trước khi học.',
    bullets: [
      'Tắm trước, rồi ăn đủ đạm và rau',
      'Chuẩn bị đồ cho ngày mai',
      'Nghỉ một chút trước khi học',
    ],
  },
  'Ăn tối sau tập': {
    summary: 'Bữa phục hồi sau gym.',
    bullets: ['Ăn nhẹ lúc 18:45 (sữa, chuối) trước khi tập', 'Sau tập ăn đủ đạm'],
  },
  'Nghỉ ngơi tự do': {
    summary: 'Khoảng trống để hồi sức, không xếp việc.',
    bullets: ['Ngủ nướng nhẹ, việc nhà, đi chơi'],
  },
  'Lên kế hoạch tuần mới': {
    summary: '20 phút chốt lại tuần.',
    bullets: ['Chọn chủ đề nghị luận và dạng toán yếu', 'Chuẩn bị đồ tập, lên thực đơn'],
  },
  'Tắt màn hình, thư giãn': {
    summary: '30 phút trước giờ ngủ.',
    bullets: ['Cất điện thoại, giãn cơ, chuẩn bị đồ cho sáng mai'],
  },
  'Gym buổi A': {
    summary: 'Khởi động 10 phút · Tuần 1–2 tập 2 hiệp, sau đó 3 hiệp (~420 kcal).',
    bullets: ['Môn thi: bật xa, 100m', 'Tạ xoay vòng, xe đạp ngắt quãng + đi bộ dốc'],
    actionLabel: 'Mở giáo án gym',
    actionRoute: '/fitness',
  },
  'Gym buổi B': {
    summary: 'Khởi động 10 phút · Tuần 1–2 tập 2 hiệp, sau đó 3 hiệp (~430 kcal).',
    bullets: ['Môn thi: xà đơn, 1500m', 'Tạ lưng và tay, đi bộ nhẹ 10 phút'],
    actionLabel: 'Mở giáo án gym',
    actionRoute: '/fitness',
  },
  'Gym buổi C': {
    summary: 'Khởi động 10 phút · Tuần 1–2 tập 2 hiệp, sau đó 3 hiệp (~500 kcal).',
    bullets: ['Môn thi: xà đơn, chạy bền, thi thử', 'Tạ toàn thân, đi bộ nhẹ 10 phút'],
    actionLabel: 'Mở giáo án gym',
    actionRoute: '/fitness',
  },
  'Zoom Nghị luận': {
    summary: 'Lớp học trực tuyến 20:00–21:30 · Luyện phần Tự luận (30 điểm).',
    bullets: [
      'Chuẩn bị dàn ý, dẫn chứng thời sự và sổ ghi chú',
      'Ôn lại cấu trúc bài nghị luận xã hội',
    ],
    actionLabel: 'Mở Sơ tuyển & VB2',
    actionRoute: '/exam',
  },
  'Zoom Toán': {
    summary: 'Lớp học trực tuyến 20:00–21:30 · Luyện phần Trắc nghiệm Toán (70 điểm).',
    bullets: [
      'Chuẩn bị máy tính, nháp và các câu sai trong tuần',
      'Ghi chú công thức giải nhanh',
    ],
    actionLabel: 'Mở Sơ tuyển & VB2',
    actionRoute: '/exam',
  },
  'Viết bài nghị luận': {
    summary: 'Tự luyện viết bài hoàn chỉnh buổi tối theo chủ đề tuần.',
    bullets: [
      'Bấm giờ 60 phút tập trung viết trọn vẹn 1 bài',
      'Đối chiếu lại lập luận và chính tả sau khi viết',
    ],
    timerMins: 60,
    timerSubject: 'Nghị luận',
  },
  'Làm đề Toán bấm giờ': {
    summary: 'Làm đề trắc nghiệm bấm giờ như thi thật.',
    bullets: [
      'Bấm giờ 90 phút tập trung, không mở tài liệu',
      'Đánh dấu các câu làm chậm để Chủ nhật sửa',
    ],
    timerMins: 90,
    timerSubject: 'Toán bấm giờ',
  },
  'Luyện đề tổng hợp': {
    summary: '14:00–17:00 · Mô phỏng bài thi VB2 150 phút (30đ tự luận + 70đ trắc nghiệm).',
    bullets: [
      'Canh thời gian chuẩn 150 phút',
      'Phân bổ hợp lý giữa phần tự luận và trắc nghiệm',
    ],
    timerMins: 150,
    timerSubject: 'Đề tổng hợp',
  },
  'Sửa đề, ghi sổ lỗi sai': {
    summary: '14:00–16:00 · Rà soát toàn bộ câu sai của tuần để không lặp lại.',
    bullets: [
      'Phân loại lỗi: nhầm công thức, đọc thiếu đề hay thiếu ý',
      'Làm lại 2–3 câu tương tự',
    ],
    timerMins: 50,
    timerSubject: 'Sửa lỗi sai',
  },
  'Đi làm': {
    summary: '08:00–18:30 từ Thứ 2 đến Thứ 6.',
    bullets: [
      'Đặt cơm nhóm trưa ưu tiên thịt nạc, nhiều rau, ít đồ chiên',
      'Uống đều 2–2,5 lít nước trong ngày, hạn chế trà sữa/nước ngọt',
    ],
    actionLabel: 'Xem thực đơn hôm nay',
    actionRoute: '/nutrition',
  },
  'Thức dậy, vệ sinh cá nhân': {
    summary: '06:30 · Khởi đầu ngày mới đúng giờ.',
    bullets: [
      'Uống 1 ly nước lọc sau khi thức dậy',
      'Chuẩn bị đồ đi làm hoặc đồ tập nếu vào Thứ 7',
    ],
  },
  'Đi ngủ': {
    summary: '22:45 · Ngủ đủ giấc để phục hồi cơ bắp và trí nhớ.',
    bullets: [
      'Hạn chế lướt điện thoại 15 phút trước khi ngủ',
      'Đảm bảo ngủ sớm trước 23h',
    ],
  },
  'Hẹn hò người yêu': {
    summary: 'Buổi tối Thứ 7 · Thời gian chất lượng bên người yêu.',
    bullets: [
      'Thoải mái thư giãn cuối tuần',
      'Nếu ăn ngoài vẫn ưu tiên vừa đủ, tránh đồ quá nhiều dầu mỡ',
    ],
  },
  'Nhắn tin / dành thời gian cho người yêu': {
    summary: 'Kết nối và trò chuyện mỗi ngày.',
    bullets: ['Dành thời gian hỏi thăm, chia sẻ sau giờ làm hoặc sau buổi học'],
  },
};

export function bmiValue(kg: number): number {
  return kg / (1.75 * 1.75);
}

export function bmiText(v: number): string {
  const category =
    v < 18.5
      ? 'Thiếu cân'
      : v < 23
        ? 'Bình thường'
        : v < 25
          ? 'Thừa cân'
          : v < 30
            ? 'Béo phì độ I'
            : 'Béo phì độ II';
  return category + (v >= 18.5 && v < 30 ? ' · đạt chuẩn tuyển' : ' · chưa đạt chuẩn tuyển');
}
