export type GymDay = 'A' | 'B' | 'C';
export type FitnessMetricKey = 'r100' | 'r1500' | 'jump' | 'pull';

export const FITNESS_TESTS: ReadonlyArray<
  readonly [FitnessMetricKey, string, string, number, -1 | 1, string]
> = [
  ['r100', 'Chạy 100m', '≤ 16 giây', 16, -1, 'giây'],
  ['r1500', 'Chạy 1500m', '≤ 7:30', 450, -1, 'phút:giây'],
  ['jump', 'Bật xa tại chỗ', '≥ 2,2 m', 2.2, 1, 'm'],
  ['pull', 'Co tay xà đơn', '≥ 12 cái', 12, 1, 'cái'],
];

export const GYM_EXERCISES: Record<GymDay, readonly string[]> = {
  A: [
    'Hack squat|L|bật xa, 100m',
    'Romanian deadlift máy Smith|L|lực đẩy hông khi bật',
    'Đẩy ngực máy|U|giữ cơ khi giảm cân',
    'Plank|p|giữ thân khi chạy',
  ],
  B: [
    'Kéo xô|U|xà đơn, *lưng chữ V',
    'Chèo cáp|U|xà đơn',
    'Máy cuốn tay trước|S|xà đơn, *bắp tay trước',
    'Chống đẩy|h|thân trên',
  ],
  C: [
    'Nhón bắp chân|L|bật, bảo vệ ống chân',
    'Leg press|L|sức chân chạy và bật',
    'Leg curl|L|phòng căng đùi sau',
    'Kéo xô tay hẹp|U|xà đơn',
    'Máy đẩy ngực dốc lên|U|*ngực trên đầy hơn',
  ],
};

export const HOME_EXERCISES: Record<GymDay, readonly string[]> = {
  A: [
    'Squat ba lô|r|bật xa, 100m',
    'Lunge|g|sải chân chạy',
    'Hip thrust ghế|r|bật xa, nước rút',
    'Chống đẩy|h|thân trên',
    'Plank|p|giữ thân khi chạy',
  ],
  B: [
    'Chèo ba lô|r|xà đơn, *lưng chữ V',
    'Step-up|g|chạy 1500m',
    'Chống đẩy tay hẹp|h|*bắp tay sau',
    'Cuốn tay với ba lô|r|*bắp tay trước',
    'Dead bug|d|bụng, giữ thân',
  ],
  C: [
    'Split squat chân kê ghế|g|sức chân chạy và bật',
    'Trượt gót trên khăn|r|phòng căng đùi sau',
    'Nhón một chân trên bậc|g|bật, bảo vệ ống chân',
    'Chống đẩy chân kê ghế|h|*ngực trên đầy hơn',
    'Gập bụng dưới sàn|r|*cơ bụng',
    'Plank nghiêng|s|giữ thân khi chạy',
  ],
};

const step = (w: number, n: number) => Math.floor((w - 1) / n);

export const V_VOLUME: Record<string, (w: number) => string> = {
  r: () => '12–15 lần',
  p: (w) => `${Math.min(60, 20 + 5 * step(w, 2))} giây`,
  s: (w) => `${Math.min(40, 15 + 5 * step(w, 3))} giây mỗi bên`,
  h: (w) => `${Math.min(16, 8 + step(w, 2))} lần`,
  d: (w) => `${Math.min(15, 10 + step(w, 3))} lần mỗi bên`,
  g: (w) => `${Math.min(12, 8 + step(w, 4))} lần mỗi chân`,
  c: (w) => `${Math.min(20, 10 + Math.floor((w - 1) * 0.6))} phút`,
};

const JUMP_DRILLS = [
  'Tập tiếp đất êm: bật nhỏ 3×5',
  'Bật xa nhẹ 4×4',
  'Bật xa hết sức 6×3, nghỉ 90 giây',
  'Bật xa 5×3; 2–4 tuần đo một lần',
];

const RUN_DRILLS = [
  'Đi bộ xen chạy chậm 20 phút',
  '5×400m, mỗi vòng 2:20, nghỉ 2 phút',
  '5×400m, mỗi vòng 2:00, nghỉ 90 giây',
  '5×400m, mỗi vòng 2:00; 2–4 tuần chạy thử 1500m một lần',
];

export const EVENT_DRILLS: Record<GymDay, ReadonlyArray<readonly [string, readonly string[]]>> = {
  A: [
    ['Bật xa', JUMP_DRILLS],
    [
      '100m',
      [
        'Chạy nâng gối 4×20m',
        '6×50m, sức 70%',
        '6×60m, sức 85–90%',
        '6×60m, sức 90%; 2–4 tuần chạy thử một lần',
      ],
    ],
  ],
  B: [
    [
      'Xà đơn',
      [
        'Treo xà 4×15 giây',
        'Hạ xà chậm 4×3',
        '5 hiệp, mỗi hiệp 60% số tối đa',
        '1 hiệp tối đa + 3 hiệp 50%',
      ],
    ],
    ['1500m', RUN_DRILLS],
  ],
  C: [
    ['Xà đơn', []],
    [
      '1500m',
      ['Chạy nhẹ xen đi bộ 25 phút', 'Chạy chậm liên tục 2 km', 'Chạy chậm 3 km', 'Chạy nhẹ 2 km'],
    ],
    [
      'Thi thử',
      [
        'Ghi mốc treo xà, chưa chạy tối đa',
        'Đo cả 4 môn rồi chọn 2',
        'Thi thử 2 môn đã chọn (2–4 tuần một lần)',
        'Thi thử 2 môn đã chọn (2–4 tuần một lần)',
      ],
    ],
  ],
};

export const TANG_LEVELS: ReadonlyArray<readonly [string, string, string]> = [
  [
    'Nền lưng, tay, lực nắm',
    'Treo xà thẳng tay 4 hiệp × 15–30 giây, rồi tập các bài kéo trong buổi',
    'treo được 30 giây và kéo xô khoảng 45 kg × 10 lần',
  ],
  [
    'Kéo có trợ lực',
    'Kéo bả vai khi treo 3×8, rồi kéo xà trợ lực (máy hoặc dây) 3×6–8',
    'đủ 3×8 với mức trợ lực khoảng 25 kg',
  ],
  [
    'Hạ xà chậm',
    'Đứng lên ghế cho cằm qua xà, hạ 3–5 giây, 4×3; thêm trợ lực 2×8',
    'hạ được 5 lần, mỗi lần 5 giây',
  ],
  ['Kéo những cái đầu tiên', '5 hiệp, mỗi hiệp 60% số tối đa', 'kéo liền được 5 cái'],
  ['Tăng dần tới 12', '1 hiệp tối đa + 3 hiệp 50%', 'kéo liền được 12 cái'],
];

export const START_WEIGHTS: Record<string, readonly [number, string]> = {
  'Goblet squat': [10, 'một quả tạ'],
  'Romanian deadlift': [30, 'cả thanh đòn'],
  'Hip thrust': [30, 'cả thanh đòn'],
  'Đẩy ngực máy': [20, 'số trên máy'],
  'Nâng tạ đơn sang ngang': [4, 'mỗi tay'],
  'Kéo xô': [30, 'số trên máy'],
  'Chèo cáp': [25, 'số trên máy'],
  'Cuốn tay trước': [6, 'mỗi tay'],
  'Đẩy vai': [6, 'mỗi tay'],
  'Duỗi tay sau với cáp': [10, 'số trên máy'],
  'Leg press': [40, 'phần đĩa lắp thêm'],
  'Leg curl': [20, 'số trên máy'],
  'Nhón bắp chân': [30, 'số trên máy'],
  'Kéo xô tay hẹp': [30, 'số trên máy'],
  'Đẩy ngực dốc lên': [8, 'mỗi tay'],
  'Gập bụng cáp': [15, 'số trên máy'],
  'Hack squat': [20, 'phần đĩa lắp thêm'],
  'Romanian deadlift máy Smith': [20, 'phần đĩa lắp thêm'],
  'Hip thrust máy': [30, 'số trên máy'],
  'Máy nâng vai ngang': [10, 'số trên máy'],
  'Máy cuốn tay trước': [10, 'số trên máy'],
  'Máy đẩy vai': [10, 'số trên máy'],
  'Máy đẩy ngực dốc lên': [15, 'số trên máy'],
};

export const EXERCISE_ALT: Record<string, string> = {
  'Hack squat': 'Leg press',
  'Romanian deadlift máy Smith': 'RDL với tạ đơn',
  'Hip thrust máy': 'Hip thrust thanh đòn',
  'Máy nâng vai ngang': 'Nâng tạ đơn sang ngang',
  'Máy cuốn tay trước': 'Cuốn tay với cáp',
  'Máy đẩy vai': 'Đẩy vai tạ đơn',
  'Máy đẩy ngực dốc lên': 'Đẩy ngực dốc tạ đơn',
};

export const EXERCISE_HOW: Record<string, string> = {
  'Goblet squat': 'Ôm tạ trước ngực, gối theo hướng mũi chân|Squat tay không, hạ chậm',
  'Romanian deadlift': 'Đẩy hông ra sau, lưng thẳng, gối hơi chùng|Dùng tạ đơn',
  Lunge: 'Bước dài, gối trước không đổ vào trong|Split squat tại chỗ',
  'Hip thrust': 'Tựa lưng lên ghế, siết mông ở đỉnh|Glute bridge dưới sàn',
  'Đẩy ngực máy': 'Ép bả vai vào ghế, không khóa khuỷu|Chống đẩy',
  'Nâng tạ đơn sang ngang': 'Nâng ngang vai, không vung người|Dây kháng lực',
  Plank: 'Khuỷu dưới vai, siết bụng và mông|Plank chống gối',
  'Kéo xô': 'Kéo thanh về ngực trên|Xà đơn có dây trợ lực',
  'Chèo cáp': 'Kéo về bụng, ép bả vai, không ngả người|Chèo tạ đơn một tay',
  'Cuốn tay trước': 'Khuỷu sát người, hạ chậm|Cuốn tạ đơn',
  'Đẩy vai': 'Siết bụng, không ưỡn lưng|Máy đẩy vai',
  'Step-up': 'Đạp bằng chân trên bục|Lunge lùi',
  'Duỗi tay sau với cáp': 'Giữ khuỷu cố định|Duỗi tạ đơn qua đầu',
  'Dead bug': 'Ép lưng xuống sàn, duỗi tay chân đối bên|Bird dog',
  'Leg press': 'Không khóa gối, không nhấc mông|Goblet squat',
  'Leg curl': 'Cuốn hết tầm, hạ chậm|Cuốn đùi với dây',
  'Nhón bắp chân': 'Nhón cao, dừng 1 giây, hạ hết tầm|Nhón một chân trên bậc',
  'Kéo xô tay hẹp': 'Kéo khuỷu sát sườn|Chèo cáp',
  'Chống đẩy': 'Thân thẳng, ngực gần chạm sàn|Chống tay lên ghế',
  'Đẩy ngực dốc lên': 'Ghế nghiêng khoảng 30°|Chống đẩy chân kê ghế',
  'Gập bụng cáp': 'Cuộn lưng, không kéo bằng tay|Gập bụng dưới sàn',
  'Plank nghiêng': 'Vai, hông, chân thẳng hàng|Chống gối',
};

export const EXERCISE_GUIDE: Record<string, string> = {
  'Goblet squat':
    'Ôm một quả tạ sát ngực, chân rộng bằng vai, mũi chân hơi xòe|Đẩy hông ra sau và hạ xuống tới khi đùi gần song song sàn, rồi đạp cả bàn chân đứng lên|Gối đổ vào trong, nhấc gót, gù lưng',
  'Romanian deadlift':
    'Đứng thẳng, cầm tạ trước đùi, gối hơi chùng|Đẩy hông ra sau, tạ trượt sát chân, dừng trước khi lưng cong, rồi siết mông đứng lên|Cong lưng, để tạ xa người, gập gối như squat',
  Lunge:
    'Đứng thẳng, hai chân rộng bằng hông|Bước dài lên trước, hạ gối sau gần sàn, đạp chân trước để về rồi đổi chân|Gối trước đổ vào trong, người đổ nhiều về trước',
  'Hip thrust':
    'Tựa lưng trên vào mép ghế, đặt tạ có đệm ngang hông|Đạp gót nâng hông tới khi thân thẳng từ vai đến gối, siết mông 1 giây, hạ chậm|Ưỡn thắt lưng, đẩy bằng mũi chân',
  'Đẩy ngực máy':
    'Chỉnh ghế để tay cầm ngang giữa ngực, ép bả vai vào ghế|Đẩy tới gần thẳng tay, thu về trong 2–3 giây|Khóa khuỷu, nhún vai, nhấc lưng khỏi ghế',
  'Nâng tạ đơn sang ngang':
    'Đứng thẳng, mỗi tay một quả bên hông, khuỷu hơi cong|Nâng ra hai bên tới ngang vai, rồi hạ chậm|Vung người, nâng quá vai, chọn tạ quá nặng',
  Plank: 'Chống khuỷu ngay dưới vai, duỗi thẳng chân|Siết bụng và mông, giữ thân thẳng, thở đều|Võng lưng, chổng mông, nín thở',
  'Kéo xô':
    'Ngồi kẹp đùi dưới đệm, nắm thanh rộng hơn vai|Hạ bả vai, kéo khuỷu xuống đưa thanh tới ngực trên, thả lên chậm|Ngả người giật tạ, kéo ra sau gáy',
  'Chèo cáp':
    'Ngồi đạp chân lên bệ, gối hơi cong, lưng thẳng|Kéo tay cầm về bụng, ép hai bả vai, rồi duỗi tay chậm|Ngả lưng lấy đà, rụt vai lên tai',
  'Cuốn tay trước':
    'Đứng thẳng, lòng bàn tay hướng trước, khuỷu sát sườn|Gập khuỷu đưa tạ lên, hạ chậm tới gần thẳng tay|Đẩy hông lấy đà, khuỷu chạy ra trước',
  'Đẩy vai': 'Ngồi tựa lưng, tạ ngang tai, cổ tay thẳng|Đẩy lên tới gần thẳng tay, hạ về ngang tai|Ưỡn thắt lưng, cố đẩy khi đau vai',
  'Step-up':
    'Đứng trước bục thấp hơn đầu gối|Đặt cả bàn chân lên bục, đạp chân đó đứng thẳng, bước xuống chậm|Bật bằng chân dưới, chọn bục quá cao',
  'Duỗi tay sau với cáp':
    'Đứng trước cáp cao, khuỷu kẹp sát sườn|Đẩy thanh xuống tới thẳng tay, trả về chậm|Khuỷu bung ra, đổ người đè tạ',
  'Dead bug':
    'Nằm ngửa, tay chỉ lên trần, gối gập 90°|Ép lưng xuống sàn, duỗi tay và chân đối bên gần sàn, thu về rồi đổi bên|Lưng nhấc khỏi sàn, làm quá nhanh',
  'Leg press':
    'Áp lưng và mông vào ghế, chân rộng bằng vai giữa bàn đạp|Mở chốt, hạ tới gối khoảng 90°, đạp ra gần thẳng chân, xong thì gài chốt|Khóa gối, cuộn mông khỏi ghế',
  'Leg curl': 'Chỉnh máy cho gối ngang trục xoay, đệm tựa trên gót|Gập gối kéo đệm về mông, trả chậm|Nhấc hông, thả tạ rơi',
  'Nhón bắp chân':
    'Đứng nửa trước bàn chân trên bệ, gót thả tự do|Nhón cao, giữ 1 giây, hạ gót thấp hơn bệ|Nhún nảy, làm nửa tầm',
  'Kéo xô tay hẹp':
    'Ngồi, nắm tay cầm hẹp, ngực hơi ưỡn|Kéo khuỷu sát sườn đưa tay cầm về ngực trên, thả lên chậm|Ngả người nhiều, chỉ kéo bằng bắp tay',
  'Chống đẩy':
    'Tay rộng hơn vai một chút, thân thẳng từ đầu tới gót|Hạ ngực gần sàn, khuỷu chếch khoảng 45°, rồi đẩy lên|Võng lưng, khuỷu bè ngang, làm nửa tầm',
  'Đẩy ngực dốc lên':
    'Ghế nghiêng khoảng 30°, tạ ngang ngực trên, ép bả vai vào ghế|Đẩy lên gần thẳng tay, hạ chậm|Ghế dốc quá, nảy tạ',
  'Gập bụng cáp':
    'Quỳ trước cáp cao, giữ dây thừng hai bên đầu|Cuộn xương sườn về phía hông, giữ hông yên, trở lên chậm|Gập ở hông, kéo bằng tay',
  'Plank nghiêng':
    'Nằm nghiêng, khuỷu dưới vai, hai chân chồng lên nhau|Nâng hông cho thân thẳng, giữ rồi đổi bên|Hông tụt, người xoay ra trước',
  'Bật xa':
    'Đứng sau vạch, chân rộng bằng hông|Vung tay ra sau, hạ hông, vung mạnh và bật về trước, tiếp đất mềm với gối chùng|Tiếp đất cứng chân, gối chụm vào trong',
  '100m':
    'Khởi động kỹ, chạy vài lượt tăng tốc nhẹ|Người hơi đổ trước, đánh tay dọc thân, tiếp đất bằng nửa trước bàn chân|Chạy hết sức khi chưa nóng người, cố sải quá dài',
  'Xà đơn':
    'Nắm xà rộng bằng vai, treo thẳng tay, siết bụng|Hạ bả vai, kéo cằm qua xà, hạ chậm tới thẳng tay|Đung đưa lấy đà, làm nửa tầm',
  '1500m':
    'Khởi động 10 phút, định trước thời gian mỗi vòng|Giữ nhịp thở và bước đều, đoạn cuối mới tăng tốc|Xuất phát quá nhanh, đau ống chân vẫn cố',
  'Hack squat':
    'Áp lưng vào đệm, vai dưới gối tựa, chân rộng bằng vai|Mở chốt, hạ tới khi đùi gần song song bàn đạp, đạp lên gần thẳng chân|Khóa gối, nhấc gót, gối chụm vào trong',
  'Romanian deadlift máy Smith':
    'Đứng sát thanh, tay rộng bằng vai, gối hơi chùng|Đẩy hông ra sau cho thanh đi sát chân, rồi siết mông đứng lên|Cong lưng, gập gối như squat',
  'Hip thrust máy':
    'Tựa lưng trên vào đệm, đặt đai hoặc thanh đệm ngang hông|Đạp gót nâng hông tới khi thân thẳng, hạ chậm|Ưỡn thắt lưng',
  'Máy nâng vai ngang':
    'Chỉnh ghế cho vai ngang trục xoay|Nâng khuỷu ra hai bên tới ngang vai, hạ chậm|Nhún vai, vung lấy đà',
  'Máy cuốn tay trước':
    'Áp bắp tay lên đệm, khuỷu ngang trục xoay|Cuốn lên, hạ chậm tới gần thẳng tay|Nhấc khuỷu khỏi đệm',
  'Máy đẩy vai':
    'Chỉnh ghế để tay cầm ngang tai, lưng tựa sát|Đẩy lên gần thẳng tay, hạ về ngang tai|Ưỡn lưng, khóa khuỷu',
  'Máy đẩy ngực dốc lên':
    'Chỉnh ghế để tay cầm ngang ngực trên, ép bả vai|Đẩy tới gần thẳng tay, thu về chậm|Nhún vai, nhấc lưng khỏi ghế',
  'Squat ba lô':
    'Ôm hoặc đeo ba lô, chân rộng bằng vai|Đẩy hông ra sau, hạ tới khi đùi gần song song sàn rồi đứng lên|Gối đổ vào trong, gù lưng',
  'Hip thrust ghế':
    'Tựa lưng trên vào ghế chắc, không trượt|Đạp gót nâng hông tới khi thân thẳng, hạ chậm|Ưỡn thắt lưng',
  'Chèo ba lô':
    'Gập hông, giữ lưng thẳng, cầm quai ba lô|Kéo ba lô về bụng, ép bả vai, hạ chậm|Cong lưng, giật lấy đà',
  'Chống đẩy tay hẹp':
    'Tay đặt hẹp hơn vai, khó quá thì chống gối|Hạ ngực gần sàn, khuỷu sát sườn, rồi đẩy lên|Võng lưng, khuỷu bè ngang',
  'Cuốn tay với ba lô': 'Đứng thẳng, cầm quai ba lô, khuỷu sát sườn|Cuốn lên, hạ chậm|Đẩy hông lấy đà',
  'Split squat chân kê ghế':
    'Gác mu chân sau lên ghế, chân trước bước xa, vịn tường nếu cần|Hạ thẳng xuống, đạp chân trước đứng lên|Gối trước đổ vào trong',
  'Trượt gót trên khăn':
    'Nằm ngửa trên sàn trơn, gót đặt trên khăn, nâng hông|Trượt gót ra xa rồi kéo về, giữ hông cao|Hông tụt, làm quá nhanh',
  'Nhón một chân trên bậc':
    'Đứng nửa bàn chân trên bậc, tay vịn tường|Nhón cao, giữ 1 giây, hạ gót thấp hơn bậc|Nhún nảy',
  'Chống đẩy chân kê ghế':
    'Gác chân lên ghế chắc không trượt, tay rộng hơn vai|Hạ ngực gần sàn rồi đẩy lên|Võng lưng',
  'Gập bụng dưới sàn': 'Nằm ngửa, gập gối, tay đặt ngang ngực|Cuộn vai khỏi sàn, hạ chậm|Kéo cổ, bật lấy đà',
};

export function goalOf(t: string, week: number): string {
  const sets = week <= 2 ? 2 : 3;
  const repPart = 'LUS'.includes(t)
    ? week <= 2
      ? '12 lần, tạ nhẹ'
      : t === 'S'
        ? '12–15 lần'
        : '10–12 lần'
    : V_VOLUME[t]?.(week) ?? '12–15 lần';
  return `${sets} hiệp × ${repPart}`;
}

export function fatOf(day: GymDay, p: number, home: boolean): string {
  if (day !== 'A') return 'Đi bộ nhẹ 10 phút (hôm nay đã có bài chạy)';
  if (home) return `Đi bộ nhanh ${day === 'A' ? '20' : p ? '30' : '20'} phút, vừa sức`;
  const main =
    '8 phút ngắt quãng trên xe đạp hoặc máy elip (30 giây nhanh + 60 giây chậm), rồi đi bộ dốc 12–17 phút';
  return main + ' (đau gối, ống chân thì thay bằng xe đạp nhẹ)';
}

export function currentTang(pullText: string | undefined, savedTang: number | null): {
  pull: number;
  n: number;
} {
  const pull = Number(String(pullText || '').replace(',', '.')) || 0;
  const fallback = pull >= 5 ? 5 : pull >= 1 ? 4 : 1;
  return { pull, n: savedTang || fallback };
}

export function drillText(
  name: string,
  template: string,
  pullText: string | undefined,
  savedTang: number | null,
): string {
  if (name !== 'Xà đơn') return template;
  const { n, pull } = currentTang(pullText, savedTang);
  const [title, work, goal] = TANG_LEVELS[Math.min(5, Math.max(1, n)) - 1];
  const w =
    pull >= 2
      ? work
          .replace('60% số tối đa', `${Math.round(pull * 0.6)} cái`)
          .replace('3 hiệp 50%', `3 hiệp × ${Math.round(pull * 0.5)} cái`)
      : work;
  return `Tầng ${n}/5, ${title}. ${w}. Lên tầng khi ${goal}.`;
}
