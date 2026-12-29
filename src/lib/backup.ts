import type { SupabaseClient } from '@supabase/supabase-js';
import { todayISOVN } from './date';
import { compressImageForUpload, MAX_FILE_BYTES, sanitizeStorageFileName } from './media';
import { MEDIA_BUCKET, STUDY_CATEGORIES, type StudyCategory } from '../hooks/useStudyData';
import type { MealKey } from '../data/nutrition';

export interface MyFlowBackupPayload {
  app: 'MyFlow';
  schemaVersion?: number;
  exportedAt?: string;
  data: {
    weights?: Array<{ date: string; kg: number }>;
    checks?: Record<string, Record<string, boolean>>;
    habits?: Record<string, Record<string, boolean>>;
    examChecks?: Record<string, boolean>;
    mealChoices?: Partial<Record<MealKey, number>>;
    customMeals?: Record<string, unknown>;
    mealChecks?: Record<string, Record<string, boolean>>;
    waterIntake?: Record<string, number>;
    weekFiles?: Record<
      string,
      Array<{
        id?: string | number;
        kind?: 'link' | 'file';
        cat?: string;
        name?: string;
        url?: string;
        note?: string;
        mime?: string;
        sizeLabel?: string;
        dataUrl?: string;
      }>
    >;
    studyNotes?: Record<string, string>;
    studyLogs?: Record<string, Array<{ subject: string; minutes: number; at: string }>>;
    fit?: Record<string, string>;
    bp?: unknown;
    energy?: { age?: number; sex?: string; act?: number };
    goal?: { kg?: number; date?: string; from?: string; fromKg?: number };
    gym?: {
      start?: string;
      tang?: number;
      kg?: Record<string, { first: number; last: number; test?: boolean }>;
      home?: Record<string, boolean>;
      done?: Record<string, string[]>;
    };
  };
  photos?: Array<{ id: string; key: string; date: string; src: string }>;
  files?: Array<{ id: string; dataUrl: string }>;
}

export interface ImportSummary {
  weights: number;
  taskChecks: number;
  habitChecks: number;
  meals: number;
  waterDays: number;
  gymSessions: number;
  gymWeights: number;
  linksAdded: number;
  linksSkippedOrUpdated: number;
  filesUploaded: number;
  filesSkipped: number;
  photosUploaded: number;
  photosSkipped: number;
  studyLogsAdded: number;
  studyLogsSkipped: number;
  warnings: string[];
}

function dataUrlToBlob(dataUrl: string): Blob {
  const parts = dataUrl.split(',');
  if (parts.length < 2) throw new Error('DataURL không hợp lệ.');
  const mimeMatch = parts[0].match(/:(.*?);/);
  const mime = mimeMatch?.[1] || 'application/octet-stream';
  const bin = atob(parts[1]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Không đọc được dữ liệu file.'));
    reader.readAsDataURL(blob);
  });
}

function normalizeCategory(raw: string | undefined): StudyCategory {
  return (STUDY_CATEGORIES as readonly string[]).includes(raw ?? '')
    ? (raw as StudyCategory)
    : 'Khác';
}

export async function importMyFlowBackup(
  sb: SupabaseClient,
  userId: string,
  payload: MyFlowBackupPayload,
  onProgress?: (msg: string) => void,
): Promise<ImportSummary> {
  if (
    !payload ||
    payload.app !== 'MyFlow' ||
    !payload.data ||
    typeof payload.data !== 'object' ||
    Array.isArray(payload.data)
  ) {
    throw new Error('Tệp không đúng định dạng sao lưu MyFlow.');
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Bạn đang mất mạng. Cần kết nối internet để khôi phục dữ liệu lên Supabase.');
  }

  const d = payload.data;
  const todayIso = todayISOVN();
  const summary: ImportSummary = {
    weights: 0,
    taskChecks: 0,
    habitChecks: 0,
    meals: 0,
    waterDays: 0,
    gymSessions: 0,
    gymWeights: 0,
    linksAdded: 0,
    linksSkippedOrUpdated: 0,
    filesUploaded: 0,
    filesSkipped: 0,
    photosUploaded: 0,
    photosSkipped: 0,
    studyLogsAdded: 0,
    studyLogsSkipped: 0,
    warnings: [],
  };

  // 1. User Settings (energy, goal, gym start/tang, mealChoices, bp)
  onProgress?.('Đang nhập cài đặt & mục tiêu...');
  const settingsPatch: Record<string, unknown> = { user_id: userId };
  if (d.energy) {
    const age = Number(d.energy.age);
    if (age >= 18 && age <= 60) settingsPatch.age = age;
    if (d.energy.sex === 'm' || d.energy.sex === 'f') settingsPatch.sex = d.energy.sex;
    const act = Number(d.energy.act);
    if ([1.2, 1.375, 1.55].includes(act)) settingsPatch.activity_level = act;
  }
  if (d.goal) {
    if (typeof d.goal.kg === 'number' && d.goal.kg >= 40 && d.goal.kg <= 200) {
      settingsPatch.goal_kg = d.goal.kg;
    }
    if (typeof d.goal.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.goal.date)) {
      settingsPatch.goal_date = d.goal.date;
    }
    if (typeof d.goal.from === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.goal.from)) {
      settingsPatch.goal_from_date = d.goal.from;
    }
    if (typeof d.goal.fromKg === 'number' && d.goal.fromKg >= 30 && d.goal.fromKg <= 250) {
      settingsPatch.goal_from_kg = d.goal.fromKg;
    }
  }
  if (d.gym) {
    if (typeof d.gym.start === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.gym.start)) {
      settingsPatch.gym_start_date = d.gym.start;
    }
    if (typeof d.gym.tang === 'number' && d.gym.tang >= 1 && d.gym.tang <= 5) {
      settingsPatch.gym_tang = d.gym.tang;
    }
  }
  if (d.mealChoices && typeof d.mealChoices === 'object') {
    settingsPatch.meal_choices = {
      sang: Number(d.mealChoices.sang ?? 0),
      trua: Number(d.mealChoices.trua ?? 0),
      toi: Number(d.mealChoices.toi ?? 0),
      phu: Number(d.mealChoices.phu ?? 0),
    };
  }
  if (d.bp !== undefined) {
    settingsPatch.legacy_bp = d.bp;
  }
  {
    const { error } = await sb.from('user_settings').upsert(settingsPatch, { onConflict: 'user_id' });
    if (error) throw error;
  }

  // 2. Weights
  if (Array.isArray(d.weights) && d.weights.length > 0) {
    onProgress?.('Đang nhập lịch sử cân nặng...');
    const byDate = new Map<string, number>();
    for (const w of d.weights) {
      if (
        w &&
        typeof w.date === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(w.date) &&
        typeof w.kg === 'number' &&
        w.kg >= 30 &&
        w.kg <= 250
      ) {
        byDate.set(w.date, w.kg);
      }
    }
    const rows = Array.from(byDate.entries()).map(([log_date, kg]) => ({
      user_id: userId,
      log_date,
      kg,
    }));
    if (rows.length > 0) {
      const { error } = await sb
        .from('weight_logs')
        .upsert(rows, { onConflict: 'user_id,log_date' });
      if (error) throw error;
      summary.weights = rows.length;
    }
  }

  // 3. Daily Task Checks
  if (d.checks && typeof d.checks === 'object') {
    onProgress?.('Đang nhập công việc đã tích theo ngày...');
    const rows: Array<{ user_id: string; log_date: string; task_name: string; done: boolean }> = [];
    for (const [dateStr, map] of Object.entries(d.checks)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || !map || typeof map !== 'object') continue;
      for (const [taskName, done] of Object.entries(map)) {
        rows.push({
          user_id: userId,
          log_date: dateStr,
          task_name: taskName,
          done: Boolean(done),
        });
      }
    }
    if (rows.length > 0) {
      const { error } = await sb
        .from('daily_task_checks')
        .upsert(rows, { onConflict: 'user_id,log_date,task_name' });
      if (error) throw error;
      summary.taskChecks = rows.length;
    }
  }

  // 4. Daily Habit Checks
  if (d.habits && typeof d.habits === 'object') {
    onProgress?.('Đang nhập thói quen hằng ngày...');
    const validHabits = new Set(['water', 'protein', 'meals', 'soda', 'sleep']);
    const rows: Array<{ user_id: string; log_date: string; habit_key: string; done: boolean }> = [];
    for (const [dateStr, map] of Object.entries(d.habits)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || !map || typeof map !== 'object') continue;
      for (const [habitKey, done] of Object.entries(map)) {
        if (!validHabits.has(habitKey)) continue;
        rows.push({
          user_id: userId,
          log_date: dateStr,
          habit_key: habitKey,
          done: Boolean(done),
        });
      }
    }
    if (rows.length > 0) {
      const { error } = await sb
        .from('daily_habit_checks')
        .upsert(rows, { onConflict: 'user_id,log_date,habit_key' });
      if (error) throw error;
      summary.habitChecks = rows.length;
    }
  }

  // 5. Daily Meals (customMeals + mealChecks merged per day & meal_key)
  onProgress?.('Đang nhập thực đơn theo ngày...');
  let rawCustom = d.customMeals ?? {};
  const legacyCustom = rawCustom as Record<string, unknown>;
  if (legacyCustom.sang || legacyCustom.trua || legacyCustom.toi || legacyCustom.phu) {
    rawCustom = { [todayIso]: legacyCustom };
  }
  const rawMealChecks = d.mealChecks ?? {};
  const allMealDates = new Set([
    ...Object.keys(rawCustom).filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k)),
    ...Object.keys(rawMealChecks).filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k)),
  ]);
  const validMealKeys: MealKey[] = ['sang', 'trua', 'toi', 'phu'];
  const mealRows: Array<Record<string, unknown>> = [];

  for (const dateStr of allMealDates) {
    const customDay = (rawCustom[dateStr] as Record<string, unknown>) ?? {};
    const checkDay = rawMealChecks[dateStr] ?? {};
    for (const mKey of validMealKeys) {
      const customItem = customDay[mKey] as
        | { name?: string; desc?: string; kcal?: number; protein?: number }
        | undefined;
      const hasCheck = mKey in checkDay;
      if (!customItem && !hasCheck) continue;

      const isCustom = Boolean(customItem && customItem.name && Number(customItem.kcal) > 0);
      mealRows.push({
        user_id: userId,
        log_date: dateStr,
        meal_key: mKey,
        choice_index: Number(d.mealChoices?.[mKey] ?? 0),
        is_custom: isCustom,
        custom_name: isCustom ? String(customItem!.name) : null,
        custom_kcal: isCustom ? Math.min(5000, Math.max(1, Math.round(Number(customItem!.kcal)))) : null,
        custom_protein: isCustom
          ? Math.min(500, Math.max(0, Math.round(Number(customItem!.protein ?? 0))))
          : null,
        custom_desc: isCustom ? customItem!.desc ?? 'Món tự nhập theo thực tế.' : null,
        checked: Boolean(checkDay[mKey]),
      });
    }
  }
  if (mealRows.length > 0) {
    const { error } = await sb
      .from('daily_meal_logs')
      .upsert(mealRows, { onConflict: 'user_id,log_date,meal_key' });
    if (error) throw error;
    summary.meals = mealRows.length;
  }

  // 6. Water Intake
  if (d.waterIntake && typeof d.waterIntake === 'object') {
    onProgress?.('Đang nhập lượng nước uống...');
    const rows = Object.entries(d.waterIntake)
      .filter(([dateStr]) => /^\d{4}-\d{2}-\d{2}$/.test(dateStr))
      .map(([log_date, ml]) => ({
        user_id: userId,
        log_date,
        amount_ml: Math.max(0, Math.min(4000, Math.round(Number(ml) || 0))),
      }));
    if (rows.length > 0) {
      const { error } = await sb
        .from('daily_water_logs')
        .upsert(rows, { onConflict: 'user_id,log_date' });
      if (error) throw error;
      summary.waterDays = rows.length;
    }
  }

  // 7. Gym sessions & exercise weights
  if (d.gym && typeof d.gym === 'object') {
    onProgress?.('Đang nhập dữ liệu gym...');
    const homeMap = d.gym.home ?? {};
    const doneMap = d.gym.done ?? {};
    const gymDates = new Set([
      ...Object.keys(homeMap).filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k)),
      ...Object.keys(doneMap).filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k)),
    ]);
    const sessionRows = Array.from(gymDates).map((log_date) => ({
      user_id: userId,
      log_date,
      is_home: Boolean(homeMap[log_date]),
      completed_exercises: Array.isArray(doneMap[log_date]) ? doneMap[log_date] : [],
    }));
    if (sessionRows.length > 0) {
      const { error } = await sb
        .from('gym_sessions')
        .upsert(sessionRows, { onConflict: 'user_id,log_date' });
      if (error) throw error;
      summary.gymSessions = sessionRows.length;
    }

    if (d.gym.kg && typeof d.gym.kg === 'object') {
      const weightRows = Object.entries(d.gym.kg)
        .filter(([, val]) => val && typeof val.last === 'number' && val.last >= 0)
        .map(([exercise_name, val]) => ({
          user_id: userId,
          exercise_name,
          first_kg: Math.max(0, Number(val.first ?? val.last)),
          last_kg: Math.max(0, Number(val.last)),
          is_test: Boolean(val.test),
        }));
      if (weightRows.length > 0) {
        const { error } = await sb
          .from('gym_exercise_weights')
          .upsert(weightRows, { onConflict: 'user_id,exercise_name' });
        if (error) throw error;
        summary.gymWeights = weightRows.length;
      }
    }
  }

  // 8. Fitness benchmarks
  if (d.fit && typeof d.fit === 'object') {
    const validMetrics = new Set(['r100', 'r1500', 'jump', 'pull']);
    const fitRows = Object.entries(d.fit)
      .filter(([k]) => validMetrics.has(k))
      .map(([metric_key, value_text]) => ({
        user_id: userId,
        metric_key,
        value_text: String(value_text ?? ''),
      }));
    if (fitRows.length > 0) {
      const { error } = await sb
        .from('fitness_benchmarks')
        .upsert(fitRows, { onConflict: 'user_id,metric_key' });
      if (error) throw error;
    }
  }

  // 9. Exam checklist
  if (d.examChecks && typeof d.examChecks === 'object') {
    const examRows = Object.entries(d.examChecks).map(([check_key, done]) => ({
      user_id: userId,
      check_key,
      done: Boolean(done),
    }));
    if (examRows.length > 0) {
      const { error } = await sb
        .from('exam_checks')
        .upsert(examRows, { onConflict: 'user_id,check_key' });
      if (error) throw error;
    }
  }

  // 10. Study notes
  if (d.studyNotes && typeof d.studyNotes === 'object') {
    onProgress?.('Đang nhập ghi chú môn học...');
    const noteRows = Object.entries(d.studyNotes).map(([session_name, content]) => ({
      user_id: userId,
      session_name,
      content: String(content ?? ''),
    }));
    if (noteRows.length > 0) {
      const { error } = await sb
        .from('study_notes')
        .upsert(noteRows, { onConflict: 'user_id,session_name' });
      if (error) throw error;
    }
  }

  // 11. Study Logs (Pomodoro history - idempotent via legacy_id = `${date}#${idx}`)
  if (d.studyLogs && typeof d.studyLogs === 'object') {
    onProgress?.('Đang nhập nhật ký Pomodoro...');
    const { data: existingLogs, error: fetchErr } = await sb
      .from('study_logs')
      .select('legacy_id')
      .eq('user_id', userId)
      .not('legacy_id', 'is', null);
    if (fetchErr) throw fetchErr;
    const existingIds = new Set((existingLogs ?? []).map((x) => x.legacy_id as string));

    const toInsert: Array<Record<string, unknown>> = [];
    for (const [dateStr, arr] of Object.entries(d.studyLogs)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || !Array.isArray(arr)) continue;
      arr.forEach((entry, idx) => {
        if (!entry || !entry.subject || !(Number(entry.minutes) > 0)) return;
        const legacyId = `${dateStr}#${idx}`;
        if (existingIds.has(legacyId)) {
          summary.studyLogsSkipped += 1;
          return;
        }
        existingIds.add(legacyId);
        toInsert.push({
          user_id: userId,
          log_date: dateStr,
          subject: String(entry.subject),
          minutes: Math.max(1, Math.round(Number(entry.minutes))),
          logged_at_time: String(entry.at || '00:00'),
          legacy_id: legacyId,
        });
      });
    }
    if (toInsert.length > 0) {
      const { error } = await sb.from('study_logs').insert(toInsert);
      if (error) throw error;
      summary.studyLogsAdded = toInsert.length;
    }
  }

  // 12. WeekFiles (links & base64 files) - idempotent via legacy_id & (session_name, url)
  if (d.weekFiles && typeof d.weekFiles === 'object') {
    onProgress?.('Đang nhập link & file tài liệu...');
    const { data: existingRes, error: resErr } = await sb
      .from('study_resources')
      .select('id, session_name, kind, url, legacy_id')
      .eq('user_id', userId);
    if (resErr) throw resErr;

    const existingByLinkKey = new Map<string, string>();
    const existingByLegacy = new Map<string, string>();
    for (const r of existingRes ?? []) {
      if (r.kind === 'link' && r.url) {
        existingByLinkKey.set(`${r.session_name}::${r.url}`, r.id);
      }
      if (r.legacy_id) {
        existingByLegacy.set(r.legacy_id, r.id);
      }
    }

    const fileMap = new Map<string, string>();
    for (const f of Array.isArray(payload.files) ? payload.files : []) {
      if (f && f.id !== undefined && typeof f.dataUrl === 'string' && /^data:/.test(f.dataUrl)) {
        fileMap.set(String(f.id), f.dataUrl);
      }
    }

    for (const [sessionName, items] of Object.entries(d.weekFiles)) {
      if (!Array.isArray(items)) continue;
      for (const item of items) {
        if (!item) continue;
        const cat = normalizeCategory(item.cat);

        if (item.kind === 'link' && item.url) {
          const linkKey = `${sessionName}::${item.url}`;
          const legacyId = `link:${sessionName}:${item.url}`;
          const existingId = existingByLinkKey.get(linkKey) ?? existingByLegacy.get(legacyId);
          if (existingId) {
            const { error } = await sb
              .from('study_resources')
              .update({
                category: cat,
                title: item.name || item.url,
                note: item.note ?? '',
              })
              .eq('id', existingId);
            if (error) throw error;
            summary.linksSkippedOrUpdated += 1;
          } else {
            const { error } = await sb.from('study_resources').insert({
              user_id: userId,
              session_name: sessionName,
              kind: 'link',
              category: cat,
              title: item.name || item.url,
              url: item.url,
              note: item.note ?? '',
              legacy_id: legacyId,
            });
            if (error) throw error;
            existingByLinkKey.set(linkKey, 'inserted');
            summary.linksAdded += 1;
          }
        } else if (item.kind === 'file') {
          const rawId = item.id !== undefined ? String(item.id) : item.name || String(Date.now());
          const legacyId = `file:${sessionName}:${rawId}`;
          const existingId = existingByLegacy.get(legacyId);
          if (existingId) {
            const { error } = await sb
              .from('study_resources')
              .update({
                category: cat,
                title: item.name || 'tai-lieu',
                note: item.note ?? '',
              })
              .eq('id', existingId);
            if (error) throw error;
            summary.filesSkipped += 1;
            continue;
          }

          const dataUrl = item.dataUrl || fileMap.get(rawId);
          if (!dataUrl || !/^data:/.test(dataUrl)) {
            summary.warnings.push(
              `Bỏ qua file "${item.name || rawId}" vì thiếu dữ liệu base64 trong tệp sao lưu.`,
            );
            continue;
          }

          const blob = dataUrlToBlob(dataUrl);
          if (blob.size > MAX_FILE_BYTES) {
            summary.warnings.push(`Bỏ qua file "${item.name || rawId}" vì vượt quá 10 MB.`);
            continue;
          }

          const safeName = sanitizeStorageFileName(item.name || 'tai-lieu');
          const storagePath = `${userId}/files/${crypto.randomUUID()}_${safeName}`;
          const { error: upErr } = await sb.storage
            .from(MEDIA_BUCKET)
            .upload(storagePath, blob, {
              contentType: item.mime || blob.type || 'application/octet-stream',
              upsert: false,
            });
          if (upErr) throw upErr;

          const { error: dbErr } = await sb.from('study_resources').insert({
            user_id: userId,
            session_name: sessionName,
            kind: 'file',
            category: cat,
            title: item.name || 'tai-lieu',
            note: item.note ?? '',
            storage_path: storagePath,
            mime_type: item.mime || blob.type || 'application/octet-stream',
            size_bytes: blob.size,
            legacy_id: legacyId,
          });
          if (dbErr) {
            await sb.storage.from(MEDIA_BUCKET).remove([storagePath]).catch(() => {});
            throw dbErr;
          }
          existingByLegacy.set(legacyId, 'inserted');
          summary.filesUploaded += 1;
        }
      }
    }
  }

  // 13. Photos (base64 -> Storage, idempotent via legacy_id)
  const rawPhotos = Array.isArray(payload.photos) ? payload.photos : [];
  if (rawPhotos.length > 0) {
    onProgress?.(`Đang tải ${rawPhotos.length} ảnh lên Storage...`);
    const { data: existingPhotos, error: pErr } = await sb
      .from('study_photos')
      .select('legacy_id')
      .eq('user_id', userId)
      .not('legacy_id', 'is', null);
    if (pErr) throw pErr;
    const existingPhotoIds = new Set((existingPhotos ?? []).map((x) => x.legacy_id as string));

    for (let i = 0; i < rawPhotos.length; i++) {
      const p = rawPhotos[i];
      if (
        !p ||
        !p.id ||
        typeof p.key !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(p.date) ||
        typeof p.src !== 'string' ||
        !/^data:image\//.test(p.src)
      ) {
        continue;
      }

      const legacyId = `photo:${String(p.id)}`;
      if (existingPhotoIds.has(legacyId)) {
        summary.photosSkipped += 1;
        continue;
      }

      onProgress?.(`Đang tải ảnh ${i + 1}/${rawPhotos.length} lên Storage...`);
      const rawBlob = dataUrlToBlob(p.src);
      const { blob } = await compressImageForUpload(rawBlob);
      const storagePath = `${userId}/photos/${crypto.randomUUID()}.jpg`;

      const { error: upErr } = await sb.storage
        .from(MEDIA_BUCKET)
        .upload(storagePath, blob, { contentType: 'image/jpeg', upsert: false });
      if (upErr) throw upErr;

      const { error: dbErr } = await sb.from('study_photos').insert({
        user_id: userId,
        session_name: p.key,
        photo_date: p.date,
        storage_path: storagePath,
        size_bytes: blob.size,
        legacy_id: legacyId,
      });
      if (dbErr) {
        await sb.storage.from(MEDIA_BUCKET).remove([storagePath]).catch(() => {});
        throw dbErr;
      }

      existingPhotoIds.add(legacyId);
      summary.photosUploaded += 1;
    }
  }

  return summary;
}

export async function exportMyFlowBackup(
  sb: SupabaseClient,
  userId: string,
  onProgress?: (msg: string) => void,
): Promise<MyFlowBackupPayload> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Bạn đang mất mạng. Cần kết nối internet để tải bản sao lưu đầy đủ từ Supabase.');
  }

  onProgress?.('Đang tổng hợp dữ liệu từ Supabase...');

  const [
    settingsRes,
    weightsRes,
    tasksRes,
    habitsRes,
    mealsRes,
    waterRes,
    gymSessionsRes,
    gymWeightsRes,
    fitRes,
    examRes,
    notesRes,
    resourcesRes,
    photosRes,
    studyLogsRes,
  ] = await Promise.all([
    sb.from('user_settings').select('*').eq('user_id', userId).maybeSingle(),
    sb.from('weight_logs').select('log_date, kg').eq('user_id', userId).order('log_date'),
    sb.from('daily_task_checks').select('log_date, task_name, done').eq('user_id', userId),
    sb.from('daily_habit_checks').select('log_date, habit_key, done').eq('user_id', userId),
    sb.from('daily_meal_logs').select('*').eq('user_id', userId),
    sb.from('daily_water_logs').select('log_date, amount_ml').eq('user_id', userId),
    sb.from('gym_sessions').select('log_date, is_home, completed_exercises').eq('user_id', userId),
    sb.from('gym_exercise_weights').select('exercise_name, first_kg, last_kg, is_test').eq('user_id', userId),
    sb.from('fitness_benchmarks').select('metric_key, value_text').eq('user_id', userId),
    sb.from('exam_checks').select('check_key, done').eq('user_id', userId),
    sb.from('study_notes').select('session_name, content').eq('user_id', userId),
    sb.from('study_resources').select('*').eq('user_id', userId).order('created_at'),
    sb.from('study_photos').select('*').eq('user_id', userId).order('created_at'),
    sb.from('study_logs').select('log_date, subject, minutes, logged_at_time').eq('user_id', userId).order('created_at'),
  ]);

  const errors = [
    settingsRes.error,
    weightsRes.error,
    tasksRes.error,
    habitsRes.error,
    mealsRes.error,
    waterRes.error,
    gymSessionsRes.error,
    gymWeightsRes.error,
    fitRes.error,
    examRes.error,
    notesRes.error,
    resourcesRes.error,
    photosRes.error,
    studyLogsRes.error,
  ].filter(Boolean);

  if (errors.length > 0) {
    throw errors[0]!;
  }

  const s = settingsRes.data;
  const checks: Record<string, Record<string, boolean>> = {};
  for (const r of tasksRes.data ?? []) {
    (checks[r.log_date] = checks[r.log_date] ?? {})[r.task_name] = Boolean(r.done);
  }

  const habits: Record<string, Record<string, boolean>> = {};
  for (const r of habitsRes.data ?? []) {
    (habits[r.log_date] = habits[r.log_date] ?? {})[r.habit_key] = Boolean(r.done);
  }

  const customMeals: Record<string, Record<string, unknown>> = {};
  const mealChecks: Record<string, Record<string, boolean>> = {};
  for (const r of mealsRes.data ?? []) {
    if (r.checked) {
      (mealChecks[r.log_date] = mealChecks[r.log_date] ?? {})[r.meal_key] = true;
    }
    if (r.is_custom && r.custom_name) {
      (customMeals[r.log_date] = customMeals[r.log_date] ?? {})[r.meal_key] = {
        name: r.custom_name,
        desc: r.custom_desc || 'Món tự nhập theo thực tế hôm nay.',
        kcal: Number(r.custom_kcal),
        protein: Number(r.custom_protein ?? 0),
      };
    }
  }

  const waterIntake: Record<string, number> = {};
  for (const r of waterRes.data ?? []) {
    waterIntake[r.log_date] = Number(r.amount_ml);
  }

  const gymHome: Record<string, boolean> = {};
  const gymDone: Record<string, string[]> = {};
  for (const r of gymSessionsRes.data ?? []) {
    if (r.is_home) gymHome[r.log_date] = true;
    if (Array.isArray(r.completed_exercises) && r.completed_exercises.length > 0) {
      gymDone[r.log_date] = r.completed_exercises;
    }
  }

  const gymKg: Record<string, { first: number; last: number; test?: boolean }> = {};
  for (const r of gymWeightsRes.data ?? []) {
    gymKg[r.exercise_name] = {
      first: Number(r.first_kg),
      last: Number(r.last_kg),
      ...(r.is_test ? { test: true } : {}),
    };
  }

  const fit: Record<string, string> = {};
  for (const r of fitRes.data ?? []) {
    fit[r.metric_key] = r.value_text ?? '';
  }

  const examChecks: Record<string, boolean> = {};
  for (const r of examRes.data ?? []) {
    examChecks[r.check_key] = Boolean(r.done);
  }

  const studyNotes: Record<string, string> = {};
  for (const r of notesRes.data ?? []) {
    studyNotes[r.session_name] = r.content ?? '';
  }

  const studyLogs: Record<string, Array<{ subject: string; minutes: number; at: string }>> = {};
  for (const r of studyLogsRes.data ?? []) {
    (studyLogs[r.log_date] = studyLogs[r.log_date] ?? []).push({
      subject: r.subject,
      minutes: Number(r.minutes),
      at: r.logged_at_time,
    });
  }

  // Resources & files
  const weekFiles: MyFlowBackupPayload['data']['weekFiles'] = {};
  const files: Array<{ id: string; dataUrl: string }> = [];
  const fileResources = (resourcesRes.data ?? []).filter((r) => r.kind === 'file' && r.storage_path);
  const fileSignedMap = new Map<string, string>();

  if (fileResources.length > 0) {
    onProgress?.(`Đang tải ${fileResources.length} file đính kèm...`);
    const { data: signedList, error: signErr } = await sb.storage
      .from(MEDIA_BUCKET)
      .createSignedUrls(
        fileResources.map((f) => f.storage_path as string),
        300,
      );
    if (signErr) throw signErr;
    for (const sItem of signedList ?? []) {
      if (sItem.path && sItem.signedUrl) fileSignedMap.set(sItem.path, sItem.signedUrl);
    }
  }

  for (const r of resourcesRes.data ?? []) {
    const list = (weekFiles[r.session_name] = weekFiles[r.session_name] ?? []);
    if (r.kind === 'link') {
      list.push({
        id: r.id,
        kind: 'link',
        cat: r.category,
        name: r.title,
        url: r.url,
        note: r.note || '',
      });
    } else {
      list.push({
        id: r.id,
        kind: 'file',
        cat: r.category,
        name: r.title,
        mime: r.mime_type || 'application/octet-stream',
        note: r.note || '',
      });
      const signedUrl = r.storage_path ? fileSignedMap.get(r.storage_path) : undefined;
      if (signedUrl) {
        const resp = await fetch(signedUrl);
        if (resp.ok) {
          const blob = await resp.blob();
          files.push({ id: String(r.id), dataUrl: await blobToDataUrl(blob) });
        }
      }
    }
  }

  // Photos
  const photos: Array<{ id: string; key: string; date: string; src: string }> = [];
  const photoRows = photosRes.data ?? [];
  if (photoRows.length > 0) {
    onProgress?.(`Đang đóng gói ${photoRows.length} ảnh...`);
    const { data: signedList, error: signErr } = await sb.storage
      .from(MEDIA_BUCKET)
      .createSignedUrls(
        photoRows.map((p) => p.storage_path),
        300,
      );
    if (signErr) throw signErr;
    const urlMap = new Map<string, string>();
    for (const sItem of signedList ?? []) {
      if (sItem.path && sItem.signedUrl) urlMap.set(sItem.path, sItem.signedUrl);
    }

    for (const p of photoRows) {
      const signedUrl = urlMap.get(p.storage_path);
      if (!signedUrl) continue;
      const resp = await fetch(signedUrl);
      if (resp.ok) {
        const blob = await resp.blob();
        photos.push({
          id: String(p.id),
          key: p.session_name,
          date: p.photo_date,
          src: await blobToDataUrl(blob),
        });
      }
    }
  }

  return {
    app: 'MyFlow',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    data: {
      weights: (weightsRes.data ?? []).map((w) => ({
        date: w.log_date,
        kg: Number(w.kg),
      })),
      checks,
      habits,
      examChecks,
      mealChoices: (s?.meal_choices as Partial<Record<MealKey, number>>) ?? {
        sang: 0,
        trua: 0,
        toi: 0,
      },
      customMeals,
      mealChecks,
      waterIntake,
      weekFiles,
      studyNotes,
      studyLogs,
      fit,
      ...(s?.legacy_bp !== null && s?.legacy_bp !== undefined ? { bp: s.legacy_bp } : {}),
      energy: {
        age: Number(s?.age ?? 23),
        sex: s?.sex ?? 'm',
        act: Number(s?.activity_level ?? 1.375),
      },
      goal: {
        kg: Number(s?.goal_kg ?? 83),
        date: s?.goal_date ?? '2027-04-30',
        from: s?.goal_from_date ?? todayISOVN(),
        fromKg: Number(s?.goal_from_kg ?? 90),
      },
      gym: {
        start: s?.gym_start_date ?? todayISOVN(),
        ...(s?.gym_tang ? { tang: Number(s.gym_tang) } : {}),
        kg: gymKg,
        home: gymHome,
        done: gymDone,
      },
    },
    photos,
    files,
  };
}
