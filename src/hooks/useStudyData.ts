import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import { todayISOVN } from '../lib/date';
import { formatAppError } from '../lib/errors';
import {
  compressImageForUpload,
  MAX_FILE_BYTES,
  sanitizeStorageFileName,
} from '../lib/media';
import { requireSupabase } from '../lib/supabase';
import { isCloudinaryUrl, uploadImageToCloudinary } from '../lib/cloudinary';

export const STUDY_CATEGORIES = ['Đề thi', 'Lý thuyết', 'Bài sửa', 'Video', 'Khác'] as const;
export type StudyCategory = (typeof STUDY_CATEGORIES)[number];

export const MEDIA_BUCKET = 'myflow-media';

export interface StudyResourceRow {
  id: string;
  session_name: string;
  kind: 'link' | 'file';
  category: StudyCategory;
  title: string;
  url: string | null;
  note: string;
  storage_path: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  created_at: string;
}

export interface StudyPhotoRow {
  id: string;
  session_name: string;
  photo_date: string;
  storage_path: string;
  size_bytes: number | null;
  created_at: string;
  signedUrl: string | null;
}

export type StudyNotesMap = Record<string, string>;

export function parseLinksInput(
  text: string,
  existingUrls: Set<string>,
  existingCount: number,
): Array<{ title: string; url: string }> {
  const results: Array<{ title: string; url: string }> = [];
  const seen = new Set(existingUrls);
  let count = existingCount;

  const lines = text.split('\n');
  for (const line of lines) {
    const urls = line.match(/https?:\/\/\S+|(www\.|[\w-]+(\.[\w-]+)+\/)\S*/gi) || [];
    const title =
      urls.length === 1
        ? line
            .replace(urls[0], '')
            .replace(/^[\s|:–-]+|[\s|:–-]+$/g, '')
            .trim()
        : '';

    for (const rawUrl of urls) {
      const normalized = /^https?:/i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
      if (seen.has(normalized)) continue;
      seen.add(normalized);
      count += 1;
      const host = normalized.split('/')[2] || 'link';
      results.push({
        title: title || `${host} · link ${count}`,
        url: normalized,
      });
    }
  }
  return results;
}

function assertOnline(actionLabel: string) {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error(`Bạn đang mất mạng. Không thể ${actionLabel}.`);
  }
}

export function useStudyData() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const resourcesQuery = useQuery({
    queryKey: ['study_resources', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async (): Promise<StudyResourceRow[]> => {
      const sb = requireSupabase();
      const { data, error } = await sb
        .from('study_resources')
        .select(
          'id, session_name, kind, category, title, url, note, storage_path, mime_type, size_bytes, created_at',
        )
        .eq('user_id', user!.id)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return (data ?? []) as StudyResourceRow[];
    },
  });

  const photosQuery = useQuery({
    queryKey: ['study_photos', user?.id],
    enabled: Boolean(user?.id),
    staleTime: 40 * 60 * 1000, // Refresh signed URLs before 60-min expiration
    queryFn: async (): Promise<StudyPhotoRow[]> => {
      const sb = requireSupabase();
      const { data, error } = await sb
        .from('study_photos')
        .select('id, session_name, photo_date, storage_path, size_bytes, created_at')
        .eq('user_id', user!.id)
        .order('created_at', { ascending: true });
      if (error) throw error;
      const rows = data ?? [];
      if (rows.length === 0) return [];

      const supabasePaths = rows
        .map((r) => r.storage_path)
        .filter((path) => !isCloudinaryUrl(path));
      const urlByPath = new Map<string, string | null>();

      if (supabasePaths.length > 0) {
        const { data: signedList, error: signError } = await sb.storage
          .from(MEDIA_BUCKET)
          .createSignedUrls(supabasePaths, 3600);

        if (signError) throw signError;
        for (const item of signedList ?? []) {
          if (item.path) {
            urlByPath.set(item.path, item.signedUrl ?? null);
          }
        }
      }

      return rows.map((r) => ({
        ...r,
        signedUrl: isCloudinaryUrl(r.storage_path)
          ? r.storage_path
          : urlByPath.get(r.storage_path) ?? null,
      }));
    },
  });

  const notesQuery = useQuery({
    queryKey: ['study_notes', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async (): Promise<StudyNotesMap> => {
      const sb = requireSupabase();
      const { data, error } = await sb
        .from('study_notes')
        .select('session_name, content')
        .eq('user_id', user!.id);
      if (error) throw error;
      const map: StudyNotesMap = {};
      for (const row of data ?? []) {
        map[row.session_name] = row.content ?? '';
      }
      return map;
    },
  });

  const addLinksMutation = useMutation({
    mutationFn: async (vars: {
      sessionName: string;
      text: string;
      category: StudyCategory;
    }) => {
      assertOnline('lưu link');
      const current = (resourcesQuery.data ?? []).filter(
        (r) => r.session_name === vars.sessionName,
      );
      const existingUrls = new Set(current.map((r) => r.url).filter((u): u is string => Boolean(u)));
      const parsed = parseLinksInput(vars.text, existingUrls, current.length);
      if (parsed.length === 0) {
        throw new Error('Không thấy link mới. Mỗi link nên bắt đầu bằng https://');
      }
      const sb = requireSupabase();
      const rows = parsed.map((p) => ({
        user_id: user!.id,
        session_name: vars.sessionName,
        kind: 'link' as const,
        category: vars.category,
        title: p.title,
        url: p.url,
        note: '',
      }));
      const { error } = await sb.from('study_resources').insert(rows);
      if (error) throw error;
      return parsed.length;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['study_resources', user?.id] });
    },
  });

  const updateResourceMutation = useMutation({
    mutationFn: async (vars: { id: string; category?: StudyCategory; note?: string }) => {
      assertOnline('cập nhật tài liệu');
      const sb = requireSupabase();
      const patch: Record<string, string> = {};
      if (vars.category !== undefined) patch.category = vars.category;
      if (vars.note !== undefined) patch.note = vars.note;
      const { error } = await sb
        .from('study_resources')
        .update(patch)
        .eq('id', vars.id)
        .eq('user_id', user!.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['study_resources', user?.id] });
    },
  });

  const uploadFileMutation = useMutation({
    mutationFn: async (vars: {
      sessionName: string;
      file: File;
      category?: StudyCategory;
    }) => {
      assertOnline('tải file lên');
      if (vars.file.size > MAX_FILE_BYTES) {
        throw new Error(
          'File lớn hơn 10 MB nên không tải lên được — bạn dán link Google Drive ở ô bên dưới nhé.',
        );
      }
      const sb = requireSupabase();
      const safeName = sanitizeStorageFileName(vars.file.name);
      const storagePath = `${user!.id}/files/${crypto.randomUUID()}_${safeName}`;

      const { error: uploadError } = await sb.storage
        .from(MEDIA_BUCKET)
        .upload(storagePath, vars.file, {
          contentType: vars.file.type || 'application/octet-stream',
          upsert: false,
        });
      if (uploadError) throw uploadError;

      const { error: dbError } = await sb.from('study_resources').insert({
        user_id: user!.id,
        session_name: vars.sessionName,
        kind: 'file',
        category: vars.category ?? 'Khác',
        title: vars.file.name,
        storage_path: storagePath,
        mime_type: vars.file.type || 'application/octet-stream',
        size_bytes: vars.file.size,
        note: '',
      });

      if (dbError) {
        // Roll back uploaded storage object so no orphan file remains
        await sb.storage.from(MEDIA_BUCKET).remove([storagePath]).catch(() => {});
        throw dbError;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['study_resources', user?.id] });
    },
  });

  const deleteResourceMutation = useMutation({
    mutationFn: async (resource: StudyResourceRow) => {
      assertOnline('xóa tài liệu');
      const sb = requireSupabase();
      if (resource.kind === 'file' && resource.storage_path) {
        const { error: storageErr } = await sb.storage
          .from(MEDIA_BUCKET)
          .remove([resource.storage_path]);
        if (storageErr) throw storageErr;
      }
      const { error: dbErr } = await sb
        .from('study_resources')
        .delete()
        .eq('id', resource.id)
        .eq('user_id', user!.id);
      if (dbErr) throw dbErr;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['study_resources', user?.id] });
    },
  });

  const uploadPhotosMutation = useMutation({
    mutationFn: async (vars: { sessionName: string; files: File[] }) => {
      assertOnline('tải ảnh lên');
      const sb = requireSupabase();
      const photoDate = todayISOVN();

      for (const file of vars.files) {
        const { blob } = await compressImageForUpload(file);
        const upload = await uploadImageToCloudinary(blob, user!.id);

        const { error: dbError } = await sb.from('study_photos').insert({
          user_id: user!.id,
          session_name: vars.sessionName,
          photo_date: photoDate,
          storage_path: upload.secure_url,
          size_bytes: upload.bytes || blob.size,
        });

        if (dbError) {
          throw dbError;
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['study_photos', user?.id] });
    },
  });

  const deletePhotoMutation = useMutation({
    mutationFn: async (photo: StudyPhotoRow) => {
      assertOnline('xóa ảnh');
      const sb = requireSupabase();
      if (!isCloudinaryUrl(photo.storage_path)) {
        const { error: storageErr } = await sb.storage
          .from(MEDIA_BUCKET)
          .remove([photo.storage_path]);
        if (storageErr) throw storageErr;
      }

      const { error: dbErr } = await sb
        .from('study_photos')
        .delete()
        .eq('id', photo.id)
        .eq('user_id', user!.id);
      if (dbErr) throw dbErr;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['study_photos', user?.id] });
    },
  });

  const saveNoteMutation = useMutation({
    mutationFn: async (vars: { sessionName: string; content: string }) => {
      assertOnline('lưu ghi chú');
      const sb = requireSupabase();
      const { error } = await sb.from('study_notes').upsert(
        {
          user_id: user!.id,
          session_name: vars.sessionName,
          content: vars.content,
        },
        { onConflict: 'user_id,session_name' },
      );
      if (error) throw error;
    },
    onSuccess: (_data, vars) => {
      queryClient.setQueryData<StudyNotesMap>(['study_notes', user?.id], (old = {}) => ({
        ...old,
        [vars.sessionName]: vars.content,
      }));
    },
  });

  const createFileSignedUrl = async (storagePath: string): Promise<string> => {
    assertOnline('mở file');
    const sb = requireSupabase();
    const { data, error } = await sb.storage.from(MEDIA_BUCKET).createSignedUrl(storagePath, 300);
    if (error || !data?.signedUrl) {
      throw error ?? new Error('Không tạo được liên kết tải file.');
    }
    return data.signedUrl;
  };

  const loadError =
    (resourcesQuery.isError && formatAppError(resourcesQuery.error, 'Không tải được tài liệu.')) ||
    (photosQuery.isError && formatAppError(photosQuery.error, 'Không tải được ảnh buổi học.')) ||
    (notesQuery.isError && formatAppError(notesQuery.error, 'Không tải được ghi chú.')) ||
    null;

  return {
    resources: resourcesQuery.data ?? [],
    photos: photosQuery.data ?? [],
    notes: notesQuery.data ?? {},
    isLoading: resourcesQuery.isLoading || photosQuery.isLoading || notesQuery.isLoading,
    loadError,
    addLinks: addLinksMutation.mutateAsync,
    updateResource: updateResourceMutation.mutateAsync,
    uploadFile: uploadFileMutation.mutateAsync,
    deleteResource: deleteResourceMutation.mutateAsync,
    uploadPhotos: uploadPhotosMutation.mutateAsync,
    deletePhoto: deletePhotoMutation.mutateAsync,
    saveNote: saveNoteMutation.mutateAsync,
    createFileSignedUrl,
  };
}
