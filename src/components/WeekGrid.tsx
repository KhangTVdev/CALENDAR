import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  evaluateDayScheduleAt,
  eventMatchesBand,
  getEventStyle,
  pickTimeInBandCell,
  reorderDayAndRecalculateTimes,
  SHORT_DAYS,
  taskUniqueKey,
  WEEK_BANDS,
  WEEK_DAY_LABELS,
  WEEK_EVENT_DETAILS,
  type WeeklyScheduleItem,
} from '../data/schedule';
import { useRealtimeClockVN } from '../hooks/useClockVN';
import { useStudyData } from '../hooks/useStudyData';
import { useWeeklySchedule } from '../hooks/useWeeklySchedule';
import { addDaysISO, getWeekdayIndexVN } from '../lib/date';
import { GymTaskBox } from './GymTaskBox';
import { StudySessionBox } from './StudySessionBox';

// Map WEEK_DAY_LABELS ['T2','T3','T4','T5','T6','T7','CN'] -> JS weekday [1,2,3,4,5,6,0]
const LABEL_TO_DAY: Record<string, number> = {
  T2: 1,
  T3: 2,
  T4: 3,
  T5: 4,
  T6: 5,
  T7: 6,
  CN: 0,
};

const DAY_TO_LABEL: Record<number, string> = {
  0: 'CN',
  1: 'T2',
  2: 'T3',
  3: 'T4',
  4: 'T5',
  5: 'T6',
  6: 'T7',
};

function nextDateForShortDay(dayName: string, todayIso: string): string {
  const targetIdx = SHORT_DAYS.indexOf(dayName as (typeof SHORT_DAYS)[number]);
  const todayIdx = getWeekdayIndexVN(todayIso);
  const delta = (targetIdx - todayIdx + 7) % 7;
  return addDaysISO(todayIso, delta);
}

/** Replace items for a given weekday in the global schedule while keeping other days intact. */
function replaceDayItems(
  allItems: WeeklyScheduleItem[],
  day: number,
  nextDayItems: WeeklyScheduleItem[],
): WeeklyScheduleItem[] {
  const others = allItems.filter((x) => x.day !== day);
  return [...others, ...nextDayItems].sort((a, b) => a.day - b.day);
}

export function WeekGrid({ mini = false }: { mini?: boolean }) {
  const navigate = useNavigate();
  const { todayIso, nowMinutes } = useRealtimeClockVN(15000);
  const { resources, photos } = useStudyData();
  const {
    effectiveSchedule,
    isCustomized,
    saveSchedule,
    resetSchedule,
    isSaving,
    saveError,
    loadError,
    clearSaveError,
  } = useWeeklySchedule();

  const [selected, setSelected] = useState<WeeklyScheduleItem | null>(null);
  const [editTime, setEditTime] = useState<string>('');
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropCellKey, setDropCellKey] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [mobileArrangeMode, setMobileArrangeMode] = useState<boolean>(false);
  const [autoRecalcTime, setAutoRecalcTime] = useState<boolean>(true);

  const draggingItem = draggingId
    ? effectiveSchedule.find((x) => x.id === draggingId) ?? null
    : null;

  const todayWeekday = getWeekdayIndexVN(todayIso);
  const todayShortDay = SHORT_DAYS[todayWeekday];
  const todayFullEvents = effectiveSchedule.filter((t) => t.day === todayWeekday);
  const todayWindowStatus = evaluateDayScheduleAt(todayFullEvents, nowMinutes);
  const defaultDayIdx = Math.max(
    0,
    WEEK_DAY_LABELS.indexOf(todayShortDay as (typeof WEEK_DAY_LABELS)[number]),
  );
  const [mobileDayIdx, setMobileDayIdx] = useState<number>(defaultDayIdx);
  const [mobileShowTable, setMobileShowTable] = useState<boolean>(false);

  useEffect(() => {
    if (!selected) return;
    setEditTime(selected.time);
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === 'Escape' &&
        !e.defaultPrevented &&
        !document.querySelector('[data-photo-lightbox]')
      ) {
        setSelected(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selected]);

  const displayedItems = effectiveSchedule.filter((t) => !mini || t.type !== 'personal');
  const visibleBands = WEEK_BANDS.filter(([, from, to]) =>
    displayedItems.some((t) => eventMatchesBand(t, from, to).matches),
  );
  const bandsToRender = visibleBands.length > 0 ? visibleBands : WEEK_BANDS;

  const countForSession = (name: string) =>
    resources.filter((r) => r.session_name === name).length;

  const photoCountForSession = (name: string) =>
    photos.filter((p) => p.session_name === name).length;

  const commitSchedule = async (next: WeeklyScheduleItem[]) => {
    clearSaveError();
    try {
      await saveSchedule(next);
    } catch {
      // surfaced via saveError
    }
  };

  const handleDropOnCell = async (targetDay: number, targetBandLabel: string) => {
    if (!draggingId) return;
    const dragged = effectiveSchedule.find((x) => x.id === draggingId);
    setDraggingId(null);
    setDropCellKey(null);
    setDropTargetId(null);
    if (!dragged || dragged.day !== targetDay) return;

    const band = WEEK_BANDS.find(([lbl]) => lbl === targetBandLabel);
    const cellItems = band
      ? effectiveSchedule.filter(
          (x) =>
            x.id !== dragged.id &&
            x.day === targetDay &&
            x.time >= band[1] &&
            x.time < band[2],
        )
      : [];

    const newTime = autoRecalcTime
      ? pickTimeInBandCell(dragged.time, cellItems, targetBandLabel)
      : dragged.time;

    const updatedDragged: WeeklyScheduleItem = {
      ...dragged,
      time: newTime,
    };

    const nextDayItems = [
      ...effectiveSchedule.filter((x) => x.day === targetDay && x.id !== dragged.id),
      updatedDragged,
    ].sort((a, b) => a.time.localeCompare(b.time));

    await commitSchedule(replaceDayItems(effectiveSchedule, targetDay, nextDayItems));
  };

  const handleDropOnItem = async (targetItem: WeeklyScheduleItem) => {
    if (!draggingId || draggingId === targetItem.id) {
      setDraggingId(null);
      setDropCellKey(null);
      setDropTargetId(null);
      return;
    }
    const dragged = effectiveSchedule.find((x) => x.id === draggingId);
    setDraggingId(null);
    setDropCellKey(null);
    setDropTargetId(null);
    if (!dragged || dragged.day !== targetItem.day) return;

    // Same-day reorder: recalculate times cleanly over the affected slice
    const dayItems = effectiveSchedule.filter((x) => x.day === dragged.day);
    const fromIdx = dayItems.findIndex((x) => x.id === dragged.id);
    const toIdx = dayItems.findIndex((x) => x.id === targetItem.id);
    if (fromIdx < 0 || toIdx < 0) return;

    const reorderedDay = reorderDayAndRecalculateTimes(
      dayItems,
      fromIdx,
      toIdx,
      autoRecalcTime,
    );
    await commitSchedule(replaceDayItems(effectiveSchedule, dragged.day, reorderedDay));
  };

  const handleMoveWithinDay = async (item: WeeklyScheduleItem, direction: -1 | 1) => {
    const visibleDayItems = effectiveSchedule.filter(
      (x) => x.day === item.day && (!mini || x.type !== 'personal'),
    );
    const visiblePos = visibleDayItems.findIndex((x) => x.id === item.id);
    const swapPos = visiblePos + direction;
    if (visiblePos < 0 || swapPos < 0 || swapPos >= visibleDayItems.length) return;

    const otherVisible = visibleDayItems[swapPos];
    const fullDayItems = effectiveSchedule.filter((x) => x.day === item.day);
    const fullFromIdx = fullDayItems.findIndex((x) => x.id === item.id);
    const fullToIdx = fullDayItems.findIndex((x) => x.id === otherVisible.id);
    if (fullFromIdx < 0 || fullToIdx < 0) return;

    const reorderedDay = reorderDayAndRecalculateTimes(
      fullDayItems,
      fullFromIdx,
      fullToIdx,
      autoRecalcTime,
    );
    await commitSchedule(replaceDayItems(effectiveSchedule, item.day, reorderedDay));
  };

  const handleSaveItemPosition = async () => {
    if (!selected) return;
    const trimmedTime = editTime.trim() || selected.time;
    const updatedItem: WeeklyScheduleItem = {
      ...selected,
      time: trimmedTime,
    };

    const nextDayItems = [
      ...effectiveSchedule.filter((x) => x.day === selected.day && x.id !== selected.id),
      updatedItem,
    ].sort((a, b) => a.time.localeCompare(b.time));

    await commitSchedule(replaceDayItems(effectiveSchedule, selected.day, nextDayItems));
    setSelected(updatedItem);
  };

  const handleResetDefault = async () => {
    if (!window.confirm('Khôi phục toàn bộ thời khóa biểu về lịch mặc định ban đầu?')) return;
    clearSaveError();
    try {
      await resetSchedule();
      setSelected(null);
    } catch {
      // surfaced via saveError
    }
  };

  const activeMobileDayName = WEEK_DAY_LABELS[mobileDayIdx];
  const activeMobileDayNum = LABEL_TO_DAY[activeMobileDayName];
  const activeMobileEvents = displayedItems.filter((t) => t.day === activeMobileDayNum);

  const detailInfo = selected
    ? WEEK_EVENT_DETAILS[selected.name] ?? {
        summary: `${selected.time} · Lịch trình trong tuần.`,
        bullets: ['Hoàn thành đúng khung giờ để giữ nhịp đều đặn.'],
      }
    : null;

  const errorBanner = saveError || loadError;

  return (
    <div className="flex flex-col gap-gutter-md">
      {errorBanner && (
        <div
          role="alert"
          className="p-gutter-md rounded-sm bg-light-secondary-container text-light-on-secondary-container font-body text-body-sm"
        >
          {errorBanner}
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm text-body-sm">
        <span className="font-body text-light-on-surface-variant flex items-center gap-1.5">
          <span className="material-symbols-outlined text-[16px] text-light-primary" aria-hidden="true">
            drag_indicator
          </span>
          <span className="hidden md:inline">
            Kéo thả lên/xuống trong cùng một ngày để đổi khung giờ hoặc thứ tự; bấm vào ô để sửa giờ.
          </span>
          <span className="md:hidden">Chọn thứ rồi bấm Sắp xếp ↑↓ để đổi thứ tự trong ngày.</span>
          {isSaving && <em className="text-light-primary not-italic ml-1">Đang lưu...</em>}
        </span>

        <div className="flex flex-wrap items-center gap-gutter-md">
          <label className="inline-flex items-center gap-1.5 cursor-pointer text-light-on-surface">
            <input
              type="checkbox"
              checked={autoRecalcTime}
              onChange={(e) => setAutoRecalcTime(e.target.checked)}
              className="rounded-xs border-light-outline-variant text-light-primary focus:ring-light-primary"
            />
            <span className="font-label text-label-sm">Tự tính lại giờ khi sắp xếp</span>
          </label>

          {isCustomized && (
            <button
              type="button"
              disabled={isSaving}
              onClick={handleResetDefault}
              className="inline-flex items-center gap-1 px-gutter-sm py-1 rounded-xs border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container text-light-on-surface font-label text-label-sm"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                restart_alt
              </span>
              <span>Khôi phục lịch mặc định</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile-friendly day tabs & card list (< md) */}
      <div className="md:hidden flex flex-col gap-gutter-sm">
        <div className="grid grid-cols-7 gap-1">
          {WEEK_DAY_LABELS.map((label, idx) => {
            const isActive = idx === mobileDayIdx;
            const isToday = label === todayShortDay;
            return (
              <button
                key={label}
                type="button"
                onClick={() => {
                  setMobileDayIdx(idx);
                  setMobileShowTable(false);
                }}
                className={`py-2 rounded-xs font-title text-label-sm text-center border transition-colors duration-state-change ${
                  isActive
                    ? 'bg-light-primary text-light-on-primary border-light-primary'
                    : isToday
                      ? 'bg-light-primary-soft text-light-primary border-light-primary'
                      : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-body text-body-sm text-light-on-surface-variant">
            {activeMobileDayName === todayShortDay
              ? `Hôm nay (${activeMobileDayName})`
              : activeMobileDayName === 'CN'
                ? 'Chủ nhật'
                : `Thứ ${activeMobileDayName.slice(1)}`}
            {' · '}
            {activeMobileEvents.length} mục
          </span>
          <div className="flex items-center gap-3">
            {!mobileShowTable && activeMobileEvents.length > 1 && (
              <button
                type="button"
                onClick={() => setMobileArrangeMode((v) => !v)}
                className={`font-label text-label-sm px-2 py-0.5 rounded-xs border ${
                  mobileArrangeMode
                    ? 'bg-light-primary text-light-on-primary border-light-primary'
                    : 'border-light-outline-variant text-light-primary'
                }`}
              >
                {mobileArrangeMode ? 'Xong sắp xếp' : 'Sắp xếp ↑↓'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setMobileShowTable((v) => !v)}
              className="font-label text-label-sm text-light-primary underline"
            >
              {mobileShowTable ? 'Xem theo ngày' : 'Bảng tuần (kéo thả)'}
            </button>
          </div>
        </div>

        {!mobileShowTable && (
          <div className="flex flex-col gap-gutter-xs">
            {activeMobileEvents.length === 0 ? (
              <p className="p-gutter-md rounded-sm border border-dashed border-light-outline-variant text-body-sm text-light-on-surface-variant text-center">
                Chưa có lịch trong ngày này.
              </p>
            ) : (
              activeMobileEvents.map((ev, idx) => {
                const isStudy = ['study', 'zoom'].includes(ev.type);
                const totalBadge = isStudy
                  ? countForSession(ev.name) + photoCountForSession(ev.name)
                  : 0;
                const isNowHere =
                  ev.day === todayWeekday &&
                  todayWindowStatus.activeTaskKeys.has(taskUniqueKey(ev));
                return (
                  <div
                    key={ev.id}
                    className={`w-full rounded-sm border flex items-stretch overflow-hidden ${
                      getEventStyle(ev)
                    } ${
                      isNowHere
                        ? 'border-light-primary ring-2 ring-light-primary'
                        : 'border-light-outline-variant'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelected(ev)}
                      className="flex-1 min-w-0 text-left p-gutter-md flex items-center justify-between gap-gutter-sm"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 font-mono text-mono-sm opacity-85">
                          <span>{ev.time}</span>
                          {isNowHere && (
                            <span className="px-1.5 py-0.5 rounded-xs bg-light-primary text-light-on-primary font-label text-[10px]">
                              Đang diễn ra
                            </span>
                          )}
                        </span>
                        <span className="font-title text-title-sm block">{ev.name}</span>
                      </div>
                      {!mobileArrangeMode && (
                        <div className="flex items-center gap-1 shrink-0">
                          {totalBadge > 0 && (
                            <span className="px-1.5 py-0.5 rounded-xs bg-light-surface-container-lowest text-light-primary font-mono text-mono-sm">
                              {totalBadge} tài liệu
                            </span>
                          )}
                          <span
                            className="material-symbols-outlined text-title-md opacity-70"
                            aria-hidden="true"
                          >
                            chevron_right
                          </span>
                        </div>
                      )}
                    </button>

                    {mobileArrangeMode && (
                      <div className="flex items-center gap-1 pr-2 bg-black/5">
                        <button
                          type="button"
                          disabled={idx === 0 || isSaving}
                          onClick={() => handleMoveWithinDay(ev, -1)}
                          aria-label={`Đưa ${ev.name} lên trên`}
                          className="p-1.5 rounded-xs bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant disabled:opacity-40"
                        >
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                            arrow_upward
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={idx === activeMobileEvents.length - 1 || isSaving}
                          onClick={() => handleMoveWithinDay(ev, 1)}
                          aria-label={`Đưa ${ev.name} xuống dưới`}
                          className="p-1.5 rounded-xs bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant disabled:opacity-40"
                        >
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                            arrow_downward
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Full week table with Drag & Drop */}
      <div
        className={`${
          mobileShowTable ? 'block' : 'hidden md:block'
        } week-scroll bg-light-surface-container-lowest border border-light-outline-variant rounded overflow-x-auto`}
      >
        <div className={mini ? 'min-w-[680px]' : 'min-w-[720px]'}>
          <table className="w-full border-collapse text-left min-w-[620px]">
            <thead>
              <tr className="bg-light-surface-container-low border-b border-light-outline-variant">
                <th className="p-gutter-sm font-label text-label-sm text-light-on-surface-variant border-r border-light-outline-variant w-16">
                  Giờ
                </th>
                {WEEK_DAY_LABELS.map((dayLabel) => {
                  const isTodayCol = dayLabel === todayShortDay;
                  return (
                    <th
                      key={dayLabel}
                      aria-current={isTodayCol ? 'date' : undefined}
                      style={isTodayCol ? { background: '#00288E', color: '#fff' } : undefined}
                      className="p-gutter-sm font-title text-title-sm text-light-on-surface text-center border-r last:border-r-0 border-light-outline-variant"
                    >
                      {dayLabel}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {(() => {
                const coveredCells = new Set<string>();
                const getCellMatches = (bIdx: number, targetDay: number) => {
                  const [, bFrom, bTo] = bandsToRender[bIdx];
                  return displayedItems
                    .filter((t) => t.day === targetDay)
                    .map((t) => ({ ev: t, ...eventMatchesBand(t, bFrom, bTo) }))
                    .filter((x) => x.matches);
                };

                return bandsToRender.map(([label, from, to], bandIdx) => (
                  <tr key={label}>
                    <td className="p-gutter-sm font-mono text-mono-sm text-light-on-surface-variant bg-light-surface-container-low border-r border-b border-light-outline-variant align-top whitespace-nowrap">
                      <span className="block font-semibold text-light-on-surface">{label}</span>
                      <span className="block text-[10px] opacity-75">
                        {from}–{to === '24:00' ? '23:59' : to}
                      </span>
                    </td>
                    {WEEK_DAY_LABELS.map((dayName) => {
                      const coverKey = `${bandIdx}-${dayName}`;
                      if (coveredCells.has(coverKey)) return null;

                      const targetDay = LABEL_TO_DAY[dayName];
                      const cellKey = `${dayName}-${label}`;
                      const cellMatches = getCellMatches(bandIdx, targetDay);

                      let rowSpan = 1;
                      if (
                        cellMatches.length === 1 &&
                        cellMatches[0].ev.type === 'work' &&
                        !cellMatches[0].isContinuation
                      ) {
                        const mainId = cellMatches[0].ev.id;
                        for (let nextIdx = bandIdx + 1; nextIdx < bandsToRender.length; nextIdx++) {
                          const nextMatches = getCellMatches(nextIdx, targetDay);
                          if (
                            nextMatches.length === 1 &&
                            nextMatches[0].ev.id === mainId &&
                            nextMatches[0].isContinuation
                          ) {
                            rowSpan += 1;
                            coveredCells.add(`${nextIdx}-${dayName}`);
                          } else {
                            break;
                          }
                        }
                      }

                      const sameDayDrag = !draggingItem || draggingItem.day === targetDay;
                      const isDropCell = dropCellKey === cellKey && sameDayDrag;

                      return (
                        <td
                          key={dayName}
                          rowSpan={rowSpan > 1 ? rowSpan : undefined}
                          onDragOver={(e) => {
                            if (!draggingItem || draggingItem.day !== targetDay) return;
                            e.preventDefault();
                            e.dataTransfer.dropEffect = 'move';
                            if (dropCellKey !== cellKey) setDropCellKey(cellKey);
                          }}
                          onDragLeave={(e) => {
                            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                              if (dropCellKey === cellKey) setDropCellKey(null);
                            }
                          }}
                          onDrop={(e) => {
                            if (!draggingItem || draggingItem.day !== targetDay) return;
                            e.preventDefault();
                            handleDropOnCell(targetDay, label);
                          }}
                          className={`${
                            rowSpan > 1 ? 'h-px' : ''
                          } p-gutter-xs border-r last:border-r-0 border-b border-light-outline-variant align-top transition-colors ${
                            isDropCell
                              ? 'bg-light-primary-soft/70 ring-2 ring-inset ring-light-primary'
                              : draggingItem && !sameDayDrag
                                ? 'opacity-45'
                                : ''
                          }`}
                        >
                          <div className="h-full flex flex-col gap-1">
                            {cellMatches.map(({ ev, isContinuation }) => {
                              const isStudy = ['study', 'zoom'].includes(ev.type);
                              const resCount = isStudy ? countForSession(ev.name) : 0;
                              const imgCount = isStudy ? photoCountForSession(ev.name) : 0;
                              const totalBadge = resCount + imgCount;
                              const isDragging = draggingId === ev.id;
                              const isDropItem = dropTargetId === ev.id && draggingId !== ev.id;
                              const isNowHere =
                                ev.day === todayWeekday &&
                                todayWindowStatus.activeTaskKeys.has(taskUniqueKey(ev));

                              return (
                                <button
                                  key={ev.id}
                                  type="button"
                                  draggable
                                  onDragStart={(e) => {
                                    setDraggingId(ev.id);
                                    e.dataTransfer.effectAllowed = 'move';
                                    e.dataTransfer.setData('text/plain', ev.id);
                                  }}
                                  onDragEnd={() => {
                                    setDraggingId(null);
                                    setDropCellKey(null);
                                    setDropTargetId(null);
                                  }}
                                  onDragOver={(e) => {
                                    if (
                                      !draggingItem ||
                                      draggingItem.id === ev.id ||
                                      draggingItem.day !== ev.day
                                    ) {
                                      return;
                                    }
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setDropTargetId(ev.id);
                                    setDropCellKey(cellKey);
                                  }}
                                  onDrop={(e) => {
                                    if (!draggingItem || draggingItem.day !== ev.day) return;
                                    e.preventDefault();
                                    e.stopPropagation();
                                    handleDropOnItem(ev);
                                  }}
                                  onClick={() => setSelected(ev)}
                                  className={`w-full text-left p-gutter-xs rounded-xs font-body text-body-sm cursor-grab active:cursor-grabbing hover:ring-2 hover:ring-light-primary transition-all duration-state-change ${
                                    rowSpan > 1 ? 'flex-1 flex flex-col justify-center' : ''
                                  } ${getEventStyle(ev)} ${
                                    isContinuation ? 'opacity-85 border-dashed' : ''
                                  } ${isNowHere ? 'ring-2 ring-light-primary shadow-sm' : ''} ${
                                    isDragging ? 'opacity-45' : ''
                                  } ${isDropItem ? 'border-t-2 border-light-primary' : ''}`}
                                >
                                  <span className="flex items-center justify-between gap-1 font-mono text-mono-sm opacity-75">
                                    <span>
                                      {ev.time}
                                      {isContinuation ? ' (tiếp)' : ''}
                                    </span>
                                    <span
                                      className="material-symbols-outlined text-[13px] opacity-60"
                                      aria-hidden="true"
                                    >
                                      drag_indicator
                                    </span>
                                  </span>
                                  <span>{ev.name}</span>
                                  {isNowHere && (
                                    <span className="block mt-0.5 text-[10px] font-label text-light-primary">
                                      ● Đang diễn ra
                                    </span>
                                  )}
                                  {totalBadge > 0 && (
                                    <span className="ml-1 px-1 rounded-xs bg-light-surface-container-lowest text-light-primary font-mono text-mono-sm">
                                      {totalBadge} tài liệu
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ));
              })()}
            </tbody>
          </table>
        </div>
      </div>

      {/* Popup chi tiết + đổi thứ/giờ */}
      {selected && detailInfo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Chi tiết ${selected.name}`}
          onClick={() => setSelected(null)}
          className="fixed inset-0 z-40 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-gutter-lg"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-2xl max-h-[90dvh] overflow-y-auto bg-light-surface-container-lowest border border-light-outline-variant rounded-t-lg sm:rounded shadow-xl flex flex-col"
          >
            <div className="sticky top-0 z-10 bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md sm:px-gutter-lg py-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex flex-wrap items-center gap-gutter-sm min-w-0">
                <span
                  className={`px-gutter-sm py-0.5 rounded-xs font-label text-label-sm ${
                    getEventStyle(selected)
                  }`}
                >
                  {DAY_TO_LABEL[selected.day]} · {selected.time}
                </span>
                <strong className="font-title text-title-md text-light-on-surface">
                  {selected.name}
                </strong>
              </div>

              <div className="flex items-center gap-gutter-xs shrink-0">
                {detailInfo.actionRoute && (
                  <button
                    type="button"
                    onClick={() => {
                      const route = detailInfo.actionRoute!;
                      setSelected(null);
                      navigate(route);
                    }}
                    className="px-gutter-md py-gutter-xs rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-sm"
                  >
                    {detailInfo.actionLabel}
                  </button>
                )}
                {detailInfo.timerMins && (
                  <button
                    type="button"
                    onClick={() => {
                      const mins = detailInfo.timerMins;
                      const subject = detailInfo.timerSubject ?? 'Toán bấm giờ';
                      setSelected(null);
                      navigate('/pomodoro', { state: { mins, subject } });
                    }}
                    className="px-gutter-md py-gutter-xs rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-sm"
                  >
                    Bấm giờ {detailInfo.timerMins} phút
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  aria-label="Đóng chi tiết"
                  className="px-gutter-sm py-gutter-xs rounded-sm border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container font-label text-label-sm text-light-on-surface-variant"
                >
                  Đóng ×
                </button>
              </div>
            </div>

            <div className="p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
              {/* Quick Time Editor (within same day only) */}
              <div className="p-gutter-sm sm:p-gutter-md rounded-sm bg-light-surface-container-low border border-light-outline-variant flex flex-wrap items-end gap-gutter-sm text-body-sm">
                <label className="flex flex-col gap-1 flex-1 min-w-[160px]">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Khung giờ trong {DAY_TO_LABEL[selected.day]} (VD: 19:30–20:45)
                  </span>
                  <input
                    type="text"
                    value={editTime}
                    onChange={(e) => setEditTime(e.target.value)}
                    placeholder="19:30–20:45"
                    className="rounded-sm border-light-outline-variant text-body-sm py-1 font-mono"
                  />
                </label>

                <button
                  type="button"
                  disabled={
                    isSaving ||
                    (editTime.trim() || selected.time) === selected.time
                  }
                  onClick={handleSaveItemPosition}
                  className="px-gutter-md py-1.5 rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-50 font-label text-label-sm"
                >
                  Lưu giờ
                </button>
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {detailInfo.summary}
                </p>
                <ul className="list-disc pl-5 font-body text-body-sm text-light-on-surface flex flex-col gap-0.5 mt-1">
                  {detailInfo.bullets.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              </div>

              {['study', 'zoom'].includes(selected.type) && (
                <div className="p-gutter-md rounded-sm bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-gutter-sm">
                  <div className="flex items-center gap-gutter-xs">
                    <span
                      className="material-symbols-outlined text-title-sm text-light-primary"
                      aria-hidden="true"
                    >
                      attach_file
                    </span>
                    <strong className="font-title text-title-sm text-light-on-surface">
                      Tài liệu, ảnh &amp; ghi chú buổi học
                    </strong>
                  </div>
                  <StudySessionBox sessionName={selected.name} defaultOpen />
                </div>
              )}

              {selected.type === 'gym' && (
                <GymTaskBox
                  taskName={selected.name}
                  logDate={nextDateForShortDay(DAY_TO_LABEL[selected.day], todayIso)}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
