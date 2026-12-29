import { WeekGrid } from '../components/WeekGrid';

export function WeekPage() {
  return (
    <section className="page-panel flex flex-col gap-gutter-lg">
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div>
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Thời khóa biểu tuần
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Lịch cố định hằng tuần (T2–CN). Bấm vào từng ô để xem chi tiết.
          </p>
        </div>
        <span className="font-mono text-mono-sm px-gutter-md py-gutter-xs rounded-xs bg-light-primary-soft text-light-on-primary-soft">
          06:30 – 22:45
        </span>
      </div>

      <WeekGrid />

      <p className="font-body text-body-sm text-light-on-surface-variant">
        * Cardio gộp vào cuối buổi gym (T3: 20–25 phút; T5, T7 có chạy: 10 phút) để hỗ trợ giảm
        cân; sáng CN để trống. Ngày quá mệt: bỏ Toán sáng trước, giữ giấc ngủ.
      </p>
    </section>
  );
}
