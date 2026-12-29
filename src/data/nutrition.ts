import { parseISODateNoon, toISODateVN } from '../lib/date';

export type MealKey = 'sang' | 'trua' | 'toi' | 'phu';

export interface MealOptionItem {
  name: string;
  desc: string;
  kcal: number;
  protein: number;
}

export interface MealGroup {
  key: MealKey;
  slot: string;
  items: MealOptionItem[];
}

export const MEAL_OPTIONS: MealGroup[] = [
  {
    key: 'sang',
    slot: 'Bữa sáng (07:00)',
    items: [
      {
        name: 'Phở bò tái chín + 1 trứng chần',
        desc: 'Ít bánh phở, nhiều thịt bò nạc và hành lá.',
        kcal: 590,
        protein: 35,
      },
      {
        name: 'Bánh mì ốp la 2 trứng + ức gà xé + sữa đậu nành',
        desc: 'Ít bơ sốt, ăn kèm dưa leo và rau thơm.',
        kcal: 580,
        protein: 36,
      },
      {
        name: 'Bún bò Huế thịt nạc + 1 trứng',
        desc: 'Hạn chế váng mỡ, thêm nhiều giá và rau sống.',
        kcal: 600,
        protein: 34,
      },
    ],
  },
  {
    key: 'trua',
    slot: 'Bữa trưa · Đặt cơm nhóm (12:00)',
    items: [
      {
        name: 'Cơm sườn nạc nướng + trứng chiên + canh rau',
        desc: 'Đặt cơm nhóm văn phòng; xin thêm thịt hoặc đậu hũ, ít mỡ hành.',
        kcal: 800,
        protein: 48,
      },
      {
        name: 'Cơm đùi gà góc tư bỏ da + rau xào',
        desc: 'Ưu tiên phần đùi/ức nạc, ăn vừa cơm.',
        kcal: 780,
        protein: 50,
      },
      {
        name: 'Cơm thịt bò xào bông cải + canh bí đỏ',
        desc: 'Dễ gọi theo suất cơm nhóm, đủ tinh bột và rau.',
        kcal: 790,
        protein: 47,
      },
      {
        name: 'Bún thịt nướng nạc + chả lụa + rau sống',
        desc: 'Nước mắm pha nhạt, không lấy đồ chiên kèm.',
        kcal: 760,
        protein: 45,
      },
    ],
  },
  {
    key: 'toi',
    slot: 'Bữa tối',
    items: [
      {
        name: 'Cơm + ức gà áp chảo + rau luộc + 1 sữa chua',
        desc: '1 chén cơm, 180g ức gà, ăn nhẹ bụng trước 21h.',
        kcal: 740,
        protein: 47,
      },
      {
        name: 'Cơm thịt heo nạc thăn kho tiêu + canh rau + 2 trứng luộc',
        desc: '1 chén cơm, 160g thịt nạc và 2 trứng bổ sung đạm.',
        kcal: 750,
        protein: 46,
      },
      {
        name: 'Thịt bò xào + 1 chén cơm + 1 hộp sữa tươi không đường',
        desc: 'Xào ít dầu, đủ đạm phục hồi sau buổi tập.',
        kcal: 740,
        protein: 46,
      },
    ],
  },
  {
    key: 'phu',
    slot: 'Bữa phụ (ngày gym)',
    items: [
      {
        name: 'Sữa tươi không đường + 1 quả chuối',
        desc: 'Ăn trước buổi tập. Chỉ cộng vào tổng khi đã tích.',
        kcal: 200,
        protein: 8,
      },
      {
        name: 'Sữa chua + trái cây',
        desc: 'Ăn nhẹ.',
        kcal: 150,
        protein: 6,
      },
    ],
  },
];

export interface EnergyPlanInput {
  currentKg: number;
  todayIso: string;
  age: number;
  sex: 'm' | 'f';
  activityLevel: number;
  goalKg: number;
  goalDate: string;
  goalFromDate: string;
  goalFromKg: number;
  weights: Array<{ log_date: string; kg: number }>;
}

export interface EnergyMilestone {
  dateIso: string;
  dateLabel: string;
  planKg: number;
  loggedKg: number | null;
  statusLabel: string;
}

export interface EnergyPlanResult {
  bmr: number;
  tdee: number;
  deficit: number;
  eatTarget: number;
  note: string;
  milestones: EnergyMilestone[];
}

export function calculateEnergyPlan(input: EnergyPlanInput): EnergyPlanResult {
  const { currentKg, todayIso, age, sex, activityLevel, goalKg, goalDate, goalFromDate, goalFromKg, weights } =
    input;

  const bmr = 10 * currentKg + 6.25 * 175 - 5 * age + (sex === 'm' ? 5 : -161);
  const tdee = bmr * activityLevel;

  const todayNoon = parseISODateNoon(todayIso);
  const start = parseISODateNoon(goalFromDate);
  const end = parseISODateNoon(goalDate);
  const DAY = 864e5;

  const days = Math.ceil((end.getTime() - todayNoon.getTime()) / DAY);
  const left = Math.max(0, currentKg - goalKg);
  const need = left ? (days > 0 ? (left * 7700) / days : 550) : 0;
  const cap = Math.min(750, tdee - bmr);
  const deficit = Math.max(0, Math.min(need, cap));
  const eatTarget = tdee - deficit;

  const vn = (d: Date) => d.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
  const num = (n: number) => n.toFixed(1).replace('.', ',');

  const safeDateText =
    need > deficit + 1 && deficit > 0
      ? `Hạn này đòi giảm quá nhanh; mức an toàn thì khoảng ${vn(
          new Date(todayNoon.getTime() + ((left * 7700) / deficit) * DAY),
        )} mới đạt. `
      : '';

  const note =
    (left
      ? `Còn ${num(left)} kg tới ${num(goalKg)} kg, hạn ${vn(end)}. `
      : 'Đã đạt cân mong muốn, ăn quanh mức TDEE để giữ. ') +
    safeDateText +
    'Số liệu là ước tính, gym đã tính trong mức vận động.';

  const rate = Math.max(
    0,
    Math.min(
      ((goalFromKg - goalKg) * 7700) / Math.max(1, (end.getTime() - start.getTime()) / DAY),
      cap,
    ),
  );

  let marks: Date[] = [];
  for (
    let m = new Date(start.getFullYear(), start.getMonth() + 1, 0, 12);
    m < end;
    m = new Date(m.getFullYear(), m.getMonth() + 2, 0, 12)
  ) {
    marks.push(m);
  }
  const step = Math.ceil((marks.length + 1) / 12);
  marks = marks.filter((_, i) => i % step === step - 1).concat(end);

  let prev = '';
  const milestones: EnergyMilestone[] = marks.map((m) => {
    const key = toISODateVN(m);
    const planKg = Math.max(
      Math.min(goalKg, goalFromKg),
      goalFromKg - (rate * (m.getTime() - start.getTime())) / DAY / 7700,
    );
    const matched = weights
      .filter((x) => x.log_date >= goalFromDate && x.log_date > prev && x.log_date <= key)
      .sort((a, b) => a.log_date.localeCompare(b.log_date))
      .pop();
    prev = key;
    const statusLabel =
      matched && key <= todayIso ? (matched.kg <= planKg + 0.2 ? ' ✓ đạt' : ' · chưa đạt') : '';
    return {
      dateIso: key,
      dateLabel: vn(m),
      planKg,
      loggedKg: matched ? matched.kg : null,
      statusLabel,
    };
  });

  return { bmr, tdee, deficit, eatTarget, note, milestones };
}
