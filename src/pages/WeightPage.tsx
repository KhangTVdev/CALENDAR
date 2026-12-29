import { useState, type FormEvent } from 'react';
import { bmiText, bmiValue } from '../data/schedule';
import { useUserSettings } from '../hooks/useUserSettings';
import { useWeightData } from '../hooks/useWeightData';
import { useTodayISOVN } from '../hooks/useClockVN';

export function WeightPage() {
  const todayIso = useTodayISOVN();
  const { settings } = useUserSettings();
  const {
    dbWeights,
    effectiveWeights,
    currentWeight,
    isLoading,
    loadError,
    upsertWeight,
    deleteWeight,
    isSaving,
    saveError,
    clearSaveError,
  } = useWeightData();

  const [weightDate, setWeightDate] = useState(todayIso);
  const [weightInput, setWeightInput] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const bmi = bmiValue(currentWeight.kg);
  const goalKg = settings?.goal_kg ?? 83;

  // Chart math matching MyFlow_Ke_hoach_2027_v2.html
  const data = [...effectiveWeights].sort((a, b) => a.log_date.localeCompare(b.log_date));
  const vals = data.map((x) => x.kg);
  const min = Math.min(goalKg, ...vals) - 1;
  const max = Math.max(goalKg, ...vals) + 1;
  const W = 650;
  const H = 190;
  const t0 = Date.parse(data[0].log_date);
  const span = Date.parse(data[data.length - 1].log_date) - t0;
  const pts: Array<[number, number]> = data.map((x) => [
    span ? 40 + ((Date.parse(x.log_date) - t0) / span) * 580 : 330,
    160 - ((x.kg - min) / (max - min)) * 130,
  ]);
  const poly = pts.map((p) => p.join(',')).join(' ');
  const targetY = 160 - ((goalKg - min) / (max - min)) * 130;

  let lastX = -99;
  const xLabels = data.map((x, i) => {
    if (pts[i][0] - lastX < 50) return null;
    lastX = pts[i][0];
    return (
      <text
        key={x.log_date}
        x={pts[i][0]}
        y="182"
        textAnchor="middle"
        fontSize="13"
        fill="#444653"
      >
        {x.log_date.slice(8)}/{x.log_date.slice(5, 7)}
      </text>
    );
  });

  const handleSaveWeight = async (e: FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    clearSaveError();

    const date = weightDate || todayIso;
    if (date > todayIso) {
      setValidationError('Ngày cân không được ở tương lai.');
      return;
    }
    const kg = parseFloat(weightInput);
    if (!Number.isFinite(kg) || kg < 30 || kg > 250) {
      setValidationError('Nhập cân nặng hợp lệ từ 30 đến 250 kg.');
      return;
    }

    try {
      await upsertWeight({ log_date: date, kg: Math.round(kg * 100) / 100 });
      setWeightInput('');
    } catch {
      // surfaced via saveError
    }
  };

  const handleDelete = async (logDate: string) => {
    if (dbWeights.length < 2) return;
    if (!window.confirm('Xóa lần cân này?')) return;
    clearSaveError();
    try {
      await deleteWeight(logDate);
    } catch {
      // surfaced via saveError
    }
  };

  const anyError = validationError || saveError || loadError;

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

      <div>
        <h2 className="font-headline text-headline-md text-light-on-surface">Cân nặng &amp; BMI</h2>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Theo dõi xu hướng giảm ~0,4–0,5 kg/tuần. Cân khoảng 3 lần/tuần rồi xem trung bình; đo
          vòng bụng 2 tuần một lần (nam nên dưới 90 cm).
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg items-stretch">
        <form
          onSubmit={handleSaveWeight}
          className="lg:col-span-2 bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-md"
        >
          <h3 className="font-title text-title-md text-light-on-surface">Ghi nhận cân nặng</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md items-end">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant">Ngày</span>
              <input
                type="date"
                value={weightDate}
                onChange={(e) => setWeightDate(e.target.value)}
                className="w-full rounded-sm border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Cân nặng (kg)
              </span>
              <input
                type="number"
                min={30}
                max={250}
                step={0.1}
                inputMode="decimal"
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                placeholder="Ví dụ 89.5"
                className="w-full rounded-sm border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-mono text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </label>

            <button
              type="submit"
              disabled={isSaving}
              className="w-full py-gutter-sm px-gutter-lg rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60 transition-colors duration-state-change"
            >
              {isSaving ? 'Đang lưu...' : 'Lưu cân nặng'}
            </button>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Chiều cao đang dùng để tính BMI: 1,75 m.
          </p>
        </form>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            BMI hiện tại
          </span>
          <div className="flex items-baseline gap-gutter-sm flex-wrap">
            <span className="font-mono text-display-md-mobile text-light-primary tabular-nums">
              {bmi.toFixed(1)}
            </span>
            <span className="px-gutter-sm py-gutter-xs rounded-xs bg-success-container text-on-success-container font-label text-label-sm">
              {bmiText(bmi)}
            </span>
          </div>
          <div className="w-full h-2 bg-light-surface-container rounded-full overflow-hidden">
            <div
              className="h-full bg-light-primary transition-all duration-state-change"
              style={{ width: `${Math.min(100, (bmi / 40) * 100)}%` }}
            />
          </div>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            BMI = cân nặng (kg) / 1,75² (Chuẩn &lt; 30)
          </span>
        </article>
      </div>

      <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-title text-title-md text-light-on-surface">Biểu đồ cân nặng</h3>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Đường xu hướng theo các lần ghi nhận.
            </p>
          </div>
          <span className="font-mono text-mono-sm text-light-tertiary">
            Mục tiêu: {goalKg} kg
          </span>
        </div>

        <div className="w-full h-44 sm:h-52 min-w-0">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-full max-w-full block">
            <line x1="40" y1="30" x2="620" y2="30" stroke="#D0D5DD" strokeWidth="1" />
            <line x1="40" y1="95" x2="620" y2="95" stroke="#D0D5DD" strokeWidth="1" />
            <line x1="40" y1="160" x2="620" y2="160" stroke="#D0D5DD" strokeWidth="1" />
            <line
              x1="40"
              y1={targetY}
              x2="620"
              y2={targetY}
              stroke="#0F766E"
              strokeWidth="1.5"
              strokeDasharray="5 4"
            />
            <text
              x="34"
              y={targetY + 4}
              textAnchor="end"
              fontFamily="Fira Code, monospace"
              fontSize="12"
              fill="#0F766E"
            >
              {goalKg}
            </text>
            <polyline
              points={poly}
              fill="none"
              stroke="#00288E"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {pts.map((p, idx) => (
              <circle
                key={data[idx].log_date}
                cx={p[0]}
                cy={p[1]}
                r="4.5"
                fill="#FFFFFF"
                stroke="#00288E"
                strokeWidth="2.5"
              />
            ))}
            {xLabels}
          </svg>
        </div>

        <div className="font-mono text-mono-sm text-light-on-surface-variant flex flex-wrap gap-gutter-md pt-gutter-sm border-t border-light-outline-variant">
          {isLoading ? (
            <span>Đang tải lịch sử cân nặng...</span>
          ) : dbWeights.length === 0 ? (
            <span>
              Chưa có lần cân nào được lưu trong DB (đang tạm hiển thị mốc mặc định 90.0 kg). Hãy
              nhập cân nặng đầu tiên ở trên.
            </span>
          ) : (
            data
              .slice()
              .reverse()
              .map((x) => (
                <span key={x.log_date}>
                  {x.log_date.split('-').reverse().join('/')}:{' '}
                  <strong className="text-light-on-surface">{x.kg.toFixed(1)} kg</strong>{' '}
                  {dbWeights.length >= 2 && (
                    <button
                      type="button"
                      onClick={() => handleDelete(x.log_date)}
                      aria-label={`Xóa lần cân ${x.log_date}`}
                      className="px-2 text-light-error"
                    >
                      ×
                    </button>
                  )}
                </span>
              ))
          )}
        </div>
      </article>
    </section>
  );
}
