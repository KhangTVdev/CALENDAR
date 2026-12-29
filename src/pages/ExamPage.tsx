import { EXAM_CHECKLIST_ITEMS, STUDY_RHYTHM_ITEMS } from '../data/exam';
import { useExamData } from '../hooks/useExamData';

export function ExamPage() {
  const { checks, isLoading, error, toggleExamCheck, clearError } = useExamData();

  const handleToggle = async (checkKey: string, done: boolean) => {
    clearError();
    try {
      await toggleExamCheck({ checkKey, done });
    } catch {
      // surfaced via error
    }
  };

  return (
    <section className="page-panel flex flex-col gap-gutter-lg">
      {error && (
        <div
          role="alert"
          className="p-gutter-md rounded-sm bg-light-secondary-container text-light-on-secondary-container font-body text-body-sm"
        >
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div>
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Sơ tuyển &amp; ôn thi VB2 Công an
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Theo dõi các mốc cần chuẩn bị; đối chiếu thông báo tuyển sinh chính thức từng năm.
          </p>
        </div>
        <span className="font-mono text-mono-sm px-gutter-md py-gutter-xs rounded-xs bg-light-primary-soft text-light-on-primary-soft">
          Mục tiêu 2027
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg items-stretch">
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
          <strong className="font-title text-title-md text-light-on-surface">
            Checklist sơ tuyển
          </strong>
          {isLoading ? (
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Đang tải checklist sơ tuyển...
            </p>
          ) : (
            <div className="flex flex-col gap-gutter-sm">
              {EXAM_CHECKLIST_ITEMS.map((item) => (
                <label
                  key={item.key}
                  className="flex items-center gap-gutter-sm font-body text-body-md text-light-on-surface cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(checks[item.key])}
                    onChange={(e) => handleToggle(item.key, e.target.checked)}
                    className="w-4 h-4 rounded-xs border-light-outline-variant text-light-primary focus:ring-light-primary"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          )}
          <div className="bg-warning-container text-on-warning-container rounded p-gutter-md font-body text-body-sm mt-auto">
            BMI 90 kg / 1,75 m là 29,4 — sát ngưỡng 30. Mục tiêu 82–84 kg tương ứng BMI 26,8–27,4.
          </div>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
          <strong className="font-title text-title-md text-light-on-surface">
            Khung bài thi (quy định 2026)
          </strong>
          <div className="divide-y divide-light-outline-variant flex flex-col">
            <div className="py-gutter-sm flex items-center justify-between gap-gutter-sm">
              <div>
                <strong className="font-title text-title-sm text-light-on-surface">Thời gian</strong>
                <p className="font-body text-body-sm text-light-on-surface-variant">150 phút</p>
              </div>
              <span className="shrink-0 px-gutter-sm py-gutter-xs rounded-xs bg-light-surface-container text-light-on-surface-variant font-label text-label-sm">
                Toàn bài
              </span>
            </div>
            <div className="py-gutter-sm flex items-center justify-between gap-gutter-sm">
              <div>
                <strong className="font-title text-title-sm text-light-on-surface">Tự luận</strong>
                <p className="font-body text-body-sm text-light-on-surface-variant">30 điểm</p>
              </div>
              <span className="shrink-0 px-gutter-sm py-gutter-xs rounded-xs bg-light-primary-soft text-light-on-primary-soft font-label text-label-sm">
                Nghị luận
              </span>
            </div>
            <div className="py-gutter-sm flex items-center justify-between gap-gutter-sm">
              <div>
                <strong className="font-title text-title-sm text-light-on-surface">
                  Trắc nghiệm tự chọn
                </strong>
                <p className="font-body text-body-sm text-light-on-surface-variant">70 điểm</p>
              </div>
              <span className="shrink-0 px-gutter-sm py-gutter-xs rounded-xs bg-light-primary-soft text-light-on-primary-soft font-label text-label-sm">
                Phần lựa chọn
              </span>
            </div>
          </div>
          <div className="bg-light-surface-container-low border border-light-outline-variant rounded p-gutter-md font-body text-body-sm text-light-on-surface-variant mt-auto">
            Cần cập nhật lại khi Bộ Công an công bố hướng dẫn tuyển sinh VB2 năm 2027. Kỳ thi 2026
            làm trên máy tính: tự luận tối đa 60 phút, trắc nghiệm tối đa 90 phút. Nếu chọn Toán
            thì là Toán cao cấp; nên tập gõ bài luận và làm đề đủ 90 phút.
          </div>
        </article>
      </div>

      <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
        <div>
          <h3 className="font-title text-title-md text-light-on-surface">Nhịp ôn tập cố định</h3>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Không xếp IELTS trong kế hoạch.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm">
          {STUDY_RHYTHM_ITEMS.map((item) => (
            <div
              key={`${item.days}-${item.title}`}
              className="flex flex-wrap items-center justify-between gap-gutter-xs p-gutter-sm border border-light-outline-variant rounded-sm"
            >
              <div className="flex items-center gap-gutter-sm">
                <span className="px-gutter-sm py-gutter-xs rounded-xs bg-light-primary-soft text-light-on-primary-soft font-mono text-mono-sm">
                  {item.days}
                </span>
                <span className="font-title text-title-sm">{item.title}</span>
              </div>
              <span className="font-mono text-mono-sm text-light-on-surface-variant">
                {item.time}
              </span>
            </div>
          ))}
        </div>
      </article>
    </section>
  );
}
