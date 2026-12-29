import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ExerciseGuideDetails } from '../components/ExerciseGuideDetails';
import { useAuth } from '../contexts/AuthContext';
import {
  currentTang,
  drillText,
  EVENT_DRILLS,
  EXERCISE_ALT,
  EXERCISE_HOW,
  fatOf,
  FITNESS_TESTS,
  goalOf,
  GYM_EXERCISES,
  HOME_EXERCISES,
  START_WEIGHTS,
  V_VOLUME,
  type FitnessMetricKey,
  type GymDay,
} from '../data/fitness';
import { useFitnessData } from '../hooks/useFitnessData';
import { getDefaultUserSettings, useUserSettings } from '../hooks/useUserSettings';
import { useTodayISOVN } from '../hooks/useClockVN';
import { addDaysISO, formatVietnameseShortDate, getWeekdayIndexVN, parseISODateNoon } from '../lib/date';

const secOf = (v: string) => {
  const [m, x] = String(v).split(':');
  return x === undefined ? Number(m) : Number(m) * 60 + Number(x);
};

const halfRound = (n: number) => Math.round(n / 2.5) * 2.5;

export function FitnessPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const todayIso = useTodayISOVN();

  const initialPick = searchParams.get('day');
  const [pickDay, setPickDay] = useState<'' | GymDay>(
    initialPick === 'A' || initialPick === 'B' || initialPick === 'C' ? initialPick : '',
  );

  const { settings, updateSettings, saveError: settingsError } = useUserSettings();
  const {
    benchmarks,
    sessions,
    exerciseWeights,
    error: fitnessError,
    saveBenchmark,
    saveSession,
    saveExerciseWeight,
    deleteExerciseWeight,
    clearError,
  } = useFitnessData();

  const [fitDraft, setFitDraft] = useState<Record<FitnessMetricKey, string>>(benchmarks);
  useEffect(() => {
    setFitDraft(benchmarks);
  }, [benchmarks]);

  const s = settings ?? getDefaultUserSettings(user?.id ?? '');
  const startIso = s.gym_start_date || todayIso;

  // Compute Monday of gym_start_date in Asia/Ho_Chi_Minh
  const startWeekday = getWeekdayIndexVN(startIso);
  const mondayIso = addDaysISO(startIso, -((startWeekday + 6) % 7));

  // Find target session date >= today and >= startIso matching pickDay (or next [2,4,6])
  const targetDayMap: Record<GymDay, number> = { A: 2, B: 4, C: 6 };
  let sessionDateIso = todayIso;
  for (let i = 0; i < 60; i++) {
    const candidate = addDaysISO(todayIso, i);
    const wd = getWeekdayIndexVN(candidate);
    const matchesPick = pickDay ? wd === targetDayMap[pickDay] : wd === 2 || wd === 4 || wd === 6;
    if (candidate >= startIso && matchesPick) {
      sessionDateIso = candidate;
      break;
    }
  }

  const sessionWeekday = getWeekdayIndexVN(sessionDateIso);
  const day: GymDay = pickDay || ({ 2: 'A', 4: 'B', 6: 'C' }[sessionWeekday] as GymDay) || 'A';

  const week = Math.max(
    1,
    Math.floor(
      (parseISODateNoon(sessionDateIso).getTime() - parseISODateNoon(mondayIso).getTime()) /
        864e5 /
        7,
    ) + 1,
  );
  const phase = week <= 3 ? 0 : week <= 7 ? 1 : week <= 11 ? 2 : 3;
  const isNow = sessionDateIso === todayIso;

  const sessionRow = sessions[sessionDateIso];
  const isHome = Boolean(sessionRow?.is_home);
  const doneSet = new Set(sessionRow?.completed_exercises ?? []);

  const drills = EVENT_DRILLS[day];
  const moves = (isHome ? HOME_EXERCISES : GYM_EXERCISES)[day];
  const allIds = [
    ...drills.map(([n]) => `thi ${n}`),
    ...moves.map((x) => x.split('|')[0]),
    'cardio',
  ];
  const doneCount = allIds.filter((id) => doneSet.has(id)).length;

  const handleToggleExercise = async (id: string, checked: boolean) => {
    clearError();
    const wasAll = allIds.every((x) => doneSet.has(x));
    const nextDone = new Set(doneSet);
    if (checked) nextDone.add(id);
    else nextDone.delete(id);
    const nowAll = allIds.every((x) => nextDone.has(x));

    try {
      await saveSession({
        log_date: sessionDateIso,
        is_home: isHome,
        completed_exercises: [...nextDone],
        syncTaskCheck:
          nowAll !== wasAll ? { taskName: `Gym buổi ${day}`, done: nowAll } : undefined,
      });
    } catch {
      // error surfaced
    }
  };

  const handleToggleHome = async (checked: boolean) => {
    clearError();
    try {
      await saveSession({
        log_date: sessionDateIso,
        is_home: checked,
        completed_exercises: sessionRow?.completed_exercises ?? [],
      });
    } catch {
      // error surfaced
    }
  };

  const handleTangStep = async (delta: number) => {
    const cur = currentTang(benchmarks.pull, s.gym_tang).n;
    const next = Math.min(5, Math.max(1, cur + delta));
    try {
      await updateSettings({ gym_tang: next });
    } catch {
      // error surfaced
    }
  };

  const handleLiftChange = async (name: string, rawValue: string) => {
    clearError();
    const v = Number(rawValue);
    const existing = exerciseWeights[name];
    try {
      if (v > 0) {
        await saveExerciseWeight({
          exercise_name: name,
          first_kg: existing && !existing.is_test ? existing.first_kg : v,
          last_kg: v,
          is_test: false,
        });
      } else {
        await deleteExerciseWeight(name);
      }
    } catch {
      // error surfaced
    }
  };

  const handleTune = async (name: string, act: 'down' | 'up' | 'ok') => {
    clearError();
    const [base, unit] = START_WEIGHTS[name];
    const d = unit === 'mỗi tay' ? 1 : 2.5;
    const k = exerciseWeights[name] ?? {
      exercise_name: name,
      first_kg: base,
      last_kg: base,
      is_test: true,
    };
    try {
      if (act === 'ok') {
        await saveExerciseWeight({
          exercise_name: name,
          first_kg: k.last_kg,
          last_kg: k.last_kg,
          is_test: false,
        });
      } else {
        const v =
          act === 'up'
            ? Math.max(k.last_kg + d, Math.round((k.last_kg * 1.15) / d) * d)
            : Math.max(d, Math.min(k.last_kg - d, Math.round((k.last_kg * 0.85) / d) * d));
        await saveExerciseWeight({
          exercise_name: name,
          first_kg: k.is_test ? v : k.first_kg,
          last_kg: v,
          is_test: k.is_test,
        });
      }
    } catch {
      // error surfaced
    }
  };

  const handleInc = async (name: string, inc: number) => {
    clearError();
    const existing = exerciseWeights[name];
    if (!existing) return;
    try {
      await saveExerciseWeight({
        ...existing,
        last_kg: existing.last_kg + inc,
      });
    } catch {
      // error surfaced
    }
  };

  const load4: Record<number, string> = {
    2: 'Đúng kỹ thuật',
    6: '+15% / +10%',
    12: '+30% / +20%',
    18: '+50% / +30%',
  };

  const anyError = fitnessError || settingsError;

  return (
    <section className="page-panel flex flex-col gap-gutter-lg">
      {anyError && (
        <div
          role="alert"
          className="p-gutter-md rounded-sm bg-light-secondary-container text-light-on-secondary-container font-body text-body-sm"
        >
          {anyError}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div>
          <h2 className="font-headline text-headline-md text-light-on-surface">Giáo án gym</h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Khởi động 10 phút. Tuần 1–2: 2 hiệp; từ tuần 3: 3 hiệp.
          </p>
        </div>
        <span className="font-mono text-mono-sm px-gutter-md py-gutter-xs rounded-xs bg-light-tertiary-container text-light-on-tertiary-container tabular-nums">
          Đủ lịch 3 buổi: ~1.350 kcal/tuần
        </span>
      </div>

      {/* 4 môn sơ tuyển */}
      <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-sm">
        <strong className="font-title text-title-md">4 môn sơ tuyển (nam, chọn 2)</strong>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm font-body text-body-sm">
          {FITNESS_TESTS.map(([k, name, std, goal, dir, unit]) => {
            const v = fitDraft[k] ?? '';
            let t = String(v || '');
            if (k === 'r1500') t = t.replace(/^(\d{1,2})[.,](\d{2})$/, '$1:$2');
            let n = t ? secOf(t.replace(',', '.')) : NaN;
            if (k === 'r1500' && n < 180) n = NaN;
            const gap = Math.round((goal - n) * dir * 100) / 100;
            const state = !(n > 0)
              ? v
                ? 'Sai định dạng (vd 7:30)'
                : 'Chưa đo'
              : gap <= 0
                ? '✓ Đạt'
                : `Còn thiếu ${gap} ${k === 'r1500' || k === 'r100' ? 'giây' : unit}`;

            return (
              <label key={k} className="p-gutter-sm rounded-sm border border-light-outline-variant">
                <strong>{name}</strong> {std}
                <span className="flex items-center gap-gutter-sm mt-1">
                  <input
                    value={v}
                    onChange={(e) => setFitDraft((prev) => ({ ...prev, [k]: e.target.value }))}
                    onBlur={(e) => {
                      const trimmed = e.target.value.trim();
                      if (trimmed !== benchmarks[k]) {
                        saveBenchmark({ metricKey: k, valueText: trimmed }).catch(() => {});
                      }
                    }}
                    placeholder={unit}
                    className="w-24 rounded-sm border-light-outline-variant text-body-sm py-1"
                  />
                  <span>{state}</span>
                </span>
              </label>
            );
          })}
        </div>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Thở ra khi đẩy, không nín thở. Thứ tự: khởi động 10 phút, bài môn thi, tạ, rồi cardio
          cuối buổi. Trễ giờ thì giảm tạ còn 2 hiệp, cardio còn 10 phút. Đau gối, cổ chân, ống
          chân thì dừng chạy, bật.
        </p>
      </article>

      {/* Lộ trình nâng dần */}
      <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
        <strong className="font-title text-title-md">Lộ trình nâng dần</strong>
        <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-gutter-sm sm:gap-gutter-md font-body text-body-sm">
          <label className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
            <span>Bắt đầu tập</span>
            <input
              type="date"
              value={startIso}
              onChange={(e) => {
                if (e.target.value) updateSettings({ gym_start_date: e.target.value }).catch(() => {});
              }}
              className="w-full sm:w-auto rounded-sm border-light-outline-variant text-body-sm py-1.5 sm:py-1"
            />
          </label>

          <label className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
            <span>Xem</span>
            <select
              value={pickDay}
              onChange={(e) => setPickDay(e.target.value as '' | GymDay)}
              className="w-full sm:w-auto rounded-sm border-light-outline-variant text-body-sm py-1.5 sm:py-1 pr-8"
            >
              <option value="">Buổi kế tiếp</option>
              <option value="A">Buổi A</option>
              <option value="B">Buổi B</option>
              <option value="C">Buổi C</option>
            </select>
          </label>
        </div>

        <p className="font-title text-title-sm text-light-primary">
          Buổi {day} · {formatVietnameseShortDate(sessionDateIso)} · Tuần {week}
        </p>

        <div className="flex flex-col gap-gutter-xs font-body text-body-sm">
          <label className="flex items-center gap-gutter-sm my-1 cursor-pointer">
            <input
              type="checkbox"
              checked={isHome}
              onChange={(e) => handleToggleHome(e.target.checked)}
              className="rounded-xs"
            />
            <strong>Không đến phòng gym, tập ở nhà</strong>
          </label>

          <div role="status">
            <strong>
              Đã xong {doneCount}/{allIds.length} bài
            </strong>
            {isNow ? '' : ' (đánh dấu được vào đúng ngày tập)'}
            <div className="h-2 mt-1 rounded-full bg-light-surface-container">
              <div
                className="h-full rounded-full bg-light-primary transition-all duration-state-change"
                style={{ width: `${(doneCount / allIds.length) * 100}%` }}
              />
            </div>
          </div>

          <h4 className="font-title text-title-sm mt-2">Môn thi</h4>
          {drills.map(([n, templates]) => {
            const id = `thi ${n}`;
            const checked = doneSet.has(id);
            return (
              <div
                key={id}
                className={`p-gutter-md rounded-sm border border-light-outline-variant ${
                  checked ? 'bg-success-container' : ''
                }`}
              >
                <label className="flex items-start gap-gutter-sm">
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={!isNow}
                    onChange={(e) => handleToggleExercise(id, e.target.checked)}
                    className="mt-1 rounded-xs"
                  />
                  <span>
                    <strong>{n}</strong>:{' '}
                    {drillText(n, templates[phase] ?? '', benchmarks.pull, s.gym_tang)}
                  </span>
                </label>
                <div className="pl-2 sm:pl-6">
                  <ExerciseGuideDetails name={n} />
                  {n === 'Xà đơn' && (
                    <div className="flex gap-gutter-sm mt-1">
                      <button
                        type="button"
                        onClick={() => handleTangStep(-1)}
                        className="px-2 py-1 rounded-sm border border-light-outline-variant text-light-primary"
                      >
                        Xuống tầng
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTangStep(1)}
                        className="px-2 py-1 rounded-sm border border-light-outline-variant text-light-primary"
                      >
                        Đạt mốc, lên tầng
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          <h4 className="font-title text-title-sm mt-2">{isHome ? 'Bài ở nhà' : 'Bài máy'}</h4>
          {moves.map((raw) => {
            const [name, t, sup] = raw.split('|');
            const lift = 'LUS'.includes(t);
            const [cue, alt] = (EXERCISE_HOW[name] || '|' + (EXERCISE_ALT[name] || '')).split('|');
            const goal = goalOf(t, week);
            const rest = t === 'L' ? '60–90' : '45–60';
            const top = t === 'S' ? 15 : 12;
            const checked = doneSet.has(name);

            const startTuple = START_WEIGHTS[name];
            const cur = exerciseWeights[name] ?? (startTuple
              ? {
                  exercise_name: name,
                  first_kg: startTuple[0],
                  last_kg: startTuple[0],
                  is_test: true,
                }
              : null);
            const step2 = startTuple && startTuple[1] === 'mỗi tay' ? 1 : 2.5;

            return (
              <div
                key={name}
                className={`p-gutter-md rounded-sm border border-light-outline-variant ${
                  checked ? 'bg-success-container' : ''
                }`}
              >
                <label className="flex items-start gap-gutter-sm">
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={!isNow}
                    onChange={(e) => handleToggleExercise(name, e.target.checked)}
                    className="mt-1 rounded-xs"
                  />
                  <span>
                    <strong>{name}</strong> · {goal}
                  </span>
                </label>

                <div className="pl-2 sm:pl-6 text-light-on-surface-variant">
                  {cue ? `${cue}. ` : ''}Nghỉ {rest} giây.
                  {alt ? (
                    <>
                      <br />
                      Máy bận: {alt}
                    </>
                  ) : null}
                  <ExerciseGuideDetails name={name} />
                  <div className="text-light-primary">
                    {sup.startsWith('*')
                      ? `Tạo dáng: ${sup.slice(1)}`
                      : `Bổ trợ: ${sup.replace(', *', ' · Tạo dáng: ')}`}
                  </div>
                </div>

                {lift && startTuple && cur && (
                  <div className="pl-2 sm:pl-6 mt-1 flex flex-wrap items-center gap-gutter-sm">
                    <label className="flex items-center gap-1">
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        defaultValue={cur.last_kg}
                        key={`${name}-${cur.last_kg}`}
                        onBlur={(e) => {
                          if (Number(e.target.value) !== cur.last_kg) {
                            handleLiftChange(name, e.target.value);
                          }
                        }}
                        className="w-20 rounded-sm border-light-outline-variant text-body-sm py-1"
                      />{' '}
                      <span>kg ({startTuple[1]})</span>
                    </label>

                    {cur.is_test ? (
                      <>
                        <span className="text-light-secondary">Mức thử</span>
                        <button
                          type="button"
                          onClick={() => handleTune(name, 'down')}
                          className="px-2 py-1 rounded-sm border border-light-outline-variant text-light-primary"
                        >
                          Nặng quá
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTune(name, 'up')}
                          className="px-2 py-1 rounded-sm border border-light-outline-variant text-light-primary"
                        >
                          Nhẹ quá
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTune(name, 'ok')}
                          className="px-2 py-1 rounded-sm border border-light-outline-variant text-light-primary"
                        >
                          Vừa sức
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => handleInc(name, step2)}
                          className="px-2 py-1 rounded-sm border border-light-outline-variant text-light-primary"
                        >
                          Đủ {top} lần, tăng {step2} kg
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTune(name, 'down')}
                          className="px-2 py-1 rounded-sm border border-light-outline-variant text-light-primary"
                        >
                          Nặng quá
                        </button>
                        <span>
                          Đích {halfRound(cur.first_kg * (t === 'L' ? 1.5 : 1.3))} kg
                        </span>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          <h4 className="font-title text-title-sm mt-2">Cuối buổi</h4>
          <div
            className={`p-gutter-md rounded-sm border border-light-outline-variant ${
              doneSet.has('cardio') ? 'bg-success-container' : ''
            }`}
          >
            <label className="flex items-start gap-gutter-sm">
              <input
                type="checkbox"
                checked={doneSet.has('cardio')}
                disabled={!isNow}
                onChange={(e) => handleToggleExercise('cardio', e.target.checked)}
                className="mt-1 rounded-xs"
              />
              <span>{fatOf(day, phase, isHome)}</span>
            </label>
          </div>
        </div>

        <strong className="font-title text-title-sm">Mốc cần đạt</strong>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[420px] text-left font-body text-body-sm">
            <thead>
              <tr>
                <th>Đến</th>
                <th>Plank</th>
                <th>Chống đẩy</th>
                <th>Tạ (chân / thân trên)</th>
              </tr>
            </thead>
            <tbody>
              {[2, 6, 12, 18].map((n) => (
                <tr key={n} className="border-t border-light-outline-variant">
                  <td className="py-1">{formatVietnameseShortDate(addDaysISO(mondayIso, n * 7 - 1))}</td>
                  <td>{V_VOLUME.p(n)}</td>
                  <td>{V_VOLUME.h(n)}</td>
                  <td>{load4[n]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>

      <div className="bg-warning-container text-on-warning-container border border-light-outline-variant rounded p-gutter-md font-body text-body-sm">
        Chọn mức tạ còn dư khoảng 2–3 lần lặp với kỹ thuật tốt. Làm các bài máy xoay vòng: xong 1
        hiệp bài này thì sang bài kia, nghỉ 45–90 giây. Nếu đau nhói, chóng mặt hoặc khó thở bất
        thường, dừng buổi tập. Không cần tập bù khi bỏ lỡ buổi.
      </div>
    </section>
  );
}
