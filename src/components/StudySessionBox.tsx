import { useEffect, useRef, useState } from 'react';
import {
  STUDY_CATEGORIES,
  useStudyData,
  type StudyCategory,
  type StudyPhotoRow,
  type StudyResourceRow,
} from '../hooks/useStudyData';
import { formatAppError } from '../lib/errors';
import { formatFileSize } from '../lib/media';
import { PhotoLightbox } from './PhotoLightbox';

interface StudySessionBoxProps {
  sessionName: string;
  defaultOpen?: boolean;
  hideFileUploadButton?: boolean;
}

export function StudySessionBox({
  sessionName,
  defaultOpen = false,
  hideFileUploadButton = false,
}: StudySessionBoxProps) {
  const {
    resources,
    photos,
    notes,
    loadError,
    addLinks,
    updateResource,
    uploadFile,
    deleteResource,
    uploadPhotos,
    deletePhoto,
    saveNote,
    createFileSignedUrl,
  } = useStudyData();

  const sessionResources = resources.filter((r) => r.session_name === sessionName);
  const sessionPhotos = photos.filter((p) => p.session_name === sessionName);
  const savedNote = notes[sessionName] ?? '';

  const [newCategory, setNewCategory] = useState<StudyCategory>('Đề thi');
  const [newLinksText, setNewLinksText] = useState('');
  const [noteDraft, setNoteDraft] = useState(savedNote);
  const [noteStatus, setNoteStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [linkNotesDraft, setLinkNotesDraft] = useState<Record<string, string>>({});
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [lightboxPhoto, setLightboxPhoto] = useState<StudyPhotoRow | null>(null);

  const noteTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setNoteDraft(savedNote);
  }, [savedNote, sessionName]);

  useEffect(() => {
    const map: Record<string, string> = {};
    for (const r of sessionResources) {
      map[r.id] = r.note ?? '';
    }
    setLinkNotesDraft(map);
  }, [resources, sessionName]);

  useEffect(() => {
    return () => {
      if (noteTimerRef.current) window.clearTimeout(noteTimerRef.current);
    };
  }, []);

  const persistNote = async (content: string) => {
    if (content === savedNote) return;
    setNoteStatus('saving');
    setActionError(null);
    try {
      await saveNote({ sessionName, content });
      setNoteStatus('saved');
    } catch (err) {
      setNoteStatus('idle');
      setActionError(formatAppError(err, 'Không lưu được ghi chú.'));
    }
  };

  const handleNoteChange = (val: string) => {
    setNoteDraft(val);
    setNoteStatus('idle');
    if (noteTimerRef.current) window.clearTimeout(noteTimerRef.current);
    noteTimerRef.current = window.setTimeout(() => {
      persistNote(val);
    }, 600);
  };

  const handleAddLinks = async () => {
    setActionError(null);
    setBusyAction('addLinks');
    try {
      await addLinks({ sessionName, text: newLinksText, category: newCategory });
      setNewLinksText('');
    } catch (err) {
      setActionError(formatAppError(err, 'Không lưu được link.'));
    } finally {
      setBusyAction(null);
    }
  };

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setActionError(null);
    setBusyAction('uploadFile');
    try {
      await uploadFile({ sessionName, file, category: newCategory });
    } catch (err) {
      setActionError(formatAppError(err, 'Không tải file lên được.'));
    } finally {
      setBusyAction(null);
    }
  };

  const handlePhotoFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    setActionError(null);
    setBusyAction('uploadPhotos');
    try {
      await uploadPhotos({ sessionName, files });
    } catch (err) {
      setActionError(
        formatAppError(err, 'Không lưu được ảnh. Hãy thử ảnh JPG/PNG hoặc kiểm tra kết nối mạng.'),
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleOpenResourceFile = async (item: StudyResourceRow) => {
    if (item.kind === 'link' && item.url) {
      window.open(item.url, '_blank', 'noopener,noreferrer');
      return;
    }
    if (!item.storage_path) return;
    setActionError(null);
    setBusyAction(`open-${item.id}`);
    try {
      const signedUrl = await createFileSignedUrl(item.storage_path);
      const win = window.open(signedUrl, '_blank', 'noopener,noreferrer');
      if (!win) {
        const a = document.createElement('a');
        a.href = signedUrl;
        a.download = item.title;
        a.rel = 'noopener noreferrer';
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
    } catch (err) {
      setActionError(formatAppError(err, 'Không mở được file từ Storage.'));
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteResource = async (item: StudyResourceRow) => {
    if (!window.confirm('Xóa mục này?')) return;
    setActionError(null);
    setBusyAction(`del-${item.id}`);
    try {
      await deleteResource(item);
    } catch (err) {
      setActionError(formatAppError(err, 'Không xóa được mục này.'));
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeletePhoto = async (photo: StudyPhotoRow) => {
    if (!window.confirm('Xóa ảnh này?')) return;
    setActionError(null);
    setBusyAction(`delphoto-${photo.id}`);
    try {
      await deletePhoto(photo);
    } catch (err) {
      setActionError(formatAppError(err, 'Không xóa được ảnh.'));
    } finally {
      setBusyAction(null);
    }
  };

  const handleCategoryChange = async (id: string, category: StudyCategory) => {
    setActionError(null);
    try {
      await updateResource({ id, category });
    } catch (err) {
      setActionError(formatAppError(err, 'Không đổi được mục.'));
    }
  };

  const handleSaveResourceNote = async (item: StudyResourceRow) => {
    const draft = linkNotesDraft[item.id] ?? '';
    if (draft === (item.note ?? '')) return;
    setActionError(null);
    try {
      await updateResource({ id: item.id, note: draft });
    } catch (err) {
      setActionError(formatAppError(err, 'Không lưu được ghi chú của link.'));
    }
  };

  const errMsg = actionError || loadError;

  const content = (
    <div className="flex flex-col gap-gutter-sm pt-gutter-sm">
      {errMsg && (
        <div
          role="alert"
          className="p-gutter-sm rounded-xs bg-light-secondary-container text-light-on-secondary-container font-body text-body-sm"
        >
          {errMsg}
        </div>
      )}

      {/* Link & File */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
        <h4 className="font-title text-title-md">Link &amp; Tài liệu ({sessionResources.length})</h4>
        {!hideFileUploadButton && (
          <label className="inline-flex items-center gap-1 px-gutter-sm py-1 rounded-xs bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-sm cursor-pointer">
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              upload_file
            </span>
            <span>{busyAction === 'uploadFile' ? 'Đang tải file...' : 'Thêm file (≤10MB)'}</span>
            <input
              type="file"
              className="hidden"
              disabled={busyAction === 'uploadFile'}
              accept=".pdf,.doc,.docx,.txt,.html,.ppt,.pptx,.xls,.xlsx"
              onChange={(e) => {
                handleFileChange(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
        )}
      </div>

      {sessionResources.length === 0 ? (
        <p className="text-light-on-surface-variant">Chưa có link hoặc file nào.</p>
      ) : (
        STUDY_CATEGORIES.map((cat) => {
          const rows = sessionResources.filter((r) => (r.category || 'Khác') === cat);
          if (rows.length === 0) return null;
          return (
            <div key={cat} className="flex flex-col gap-gutter-xs">
              <strong>
                {cat} ({rows.length})
              </strong>
              {rows.map((item) => (
                <div
                  key={item.id}
                  className="p-gutter-sm rounded-sm border border-light-outline-variant flex flex-col gap-gutter-xs bg-light-surface-container-lowest"
                >
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-gutter-xs sm:gap-gutter-sm">
                    {item.kind === 'link' && item.url && /^https?:/i.test(item.url) ? (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full sm:w-auto sm:flex-1 min-w-0 truncate text-light-primary underline"
                      >
                        {item.title}
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleOpenResourceFile(item)}
                        disabled={busyAction === `open-${item.id}`}
                        className="w-full sm:w-auto sm:flex-1 min-w-0 truncate text-left text-light-primary underline"
                      >
                        {busyAction === `open-${item.id}`
                          ? 'Đang mở...'
                          : `${item.title}${item.size_bytes ? ` (${formatFileSize(item.size_bytes)})` : ''}`}
                      </button>
                    )}

                    <select
                      aria-label="Mục"
                      value={item.category}
                      onChange={(e) =>
                        handleCategoryChange(item.id, e.target.value as StudyCategory)
                      }
                      className="rounded-sm border-light-outline-variant text-body-sm py-1 ml-auto sm:ml-0"
                    >
                      {STUDY_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      disabled={busyAction === `del-${item.id}`}
                      onClick={() => handleDeleteResource(item)}
                      aria-label={`Xóa ${item.title}`}
                      className="px-2 text-light-error"
                    >
                      ×
                    </button>
                  </div>

                  <input
                    type="text"
                    value={linkNotesDraft[item.id] ?? ''}
                    onChange={(e) =>
                      setLinkNotesDraft((prev) => ({ ...prev, [item.id]: e.target.value }))
                    }
                    onBlur={() => handleSaveResourceNote(item)}
                    placeholder="Ghi chú cho link/file này"
                    className="rounded-sm border-light-outline-variant text-body-sm w-full py-1"
                  />
                </div>
              ))}
            </div>
          );
        })
      )}

      <label className="flex items-center gap-2">
        <span>Thêm vào mục</span>
        <select
          value={newCategory}
          onChange={(e) => setNewCategory(e.target.value as StudyCategory)}
          className="rounded-sm border-light-outline-variant text-body-sm py-1"
        >
          {STUDY_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>

      <textarea
        rows={2}
        value={newLinksText}
        onChange={(e) => setNewLinksText(e.target.value)}
        aria-label="Link mới"
        placeholder="Mỗi dòng một link, có thể ghi tên phía trước"
        className="rounded-sm border-light-outline-variant text-body-sm w-full"
      />

      <button
        type="button"
        disabled={busyAction === 'addLinks'}
        onClick={handleAddLinks}
        className="self-start px-gutter-md py-1 rounded-sm bg-light-primary text-light-on-primary disabled:opacity-60"
      >
        {busyAction === 'addLinks' ? 'Đang lưu...' : 'Lưu link'}
      </button>

      {/* Ảnh */}
      <h4 className="font-title text-title-md mt-1">Ảnh ({sessionPhotos.length})</h4>
      <div className="flex flex-wrap items-start gap-gutter-sm">
        {sessionPhotos.map((p) => (
          <div key={p.id} className="flex flex-col items-center gap-1">
            <button
              type="button"
              onClick={() => setLightboxPhoto(p)}
              title="Bấm để xem phóng to nét gốc"
              className="rounded-sm overflow-hidden border border-light-outline-variant hover:ring-2 hover:ring-light-primary"
            >
              {p.signedUrl ? (
                <img
                  src={p.signedUrl}
                  alt={`Ảnh ngày ${p.photo_date}`}
                  loading="lazy"
                  className="w-24 h-24 object-cover block"
                />
              ) : (
                <div className="w-24 h-24 flex items-center justify-center bg-light-surface-container text-body-sm text-light-on-surface-variant">
                  Lỗi tải
                </div>
              )}
            </button>
            <span className="font-mono text-mono-sm text-light-on-surface-variant">
              {p.photo_date.slice(8)}/{p.photo_date.slice(5, 7)}{' '}
              <button
                type="button"
                disabled={busyAction === `delphoto-${p.id}`}
                onClick={() => handleDeletePhoto(p)}
                aria-label="Xóa ảnh"
                className="px-1.5 text-light-error"
              >
                ×
              </button>
            </span>
          </div>
        ))}

        <div className="flex flex-wrap gap-gutter-xs items-center">
          <label className="cursor-pointer inline-flex items-center gap-1 px-gutter-md py-1.5 rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-within:ring-2">
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              photo_library
            </span>
            <span>{busyAction === 'uploadPhotos' ? 'Đang nén & tải...' : 'Chọn ảnh'}</span>
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={busyAction === 'uploadPhotos'}
              onChange={(e) => {
                handlePhotoFiles(e.target.files);
                e.target.value = '';
              }}
              className="sr-only"
            />
          </label>

          <label className="cursor-pointer inline-flex items-center gap-1 px-gutter-md py-1.5 rounded-sm border border-light-primary bg-light-primary-soft text-light-primary hover:bg-light-surface-container-low focus-within:ring-2">
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              photo_camera
            </span>
            <span>Chụp ảnh</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              disabled={busyAction === 'uploadPhotos'}
              onChange={(e) => {
                handlePhotoFiles(e.target.files);
                e.target.value = '';
              }}
              className="sr-only"
            />
          </label>
        </div>
      </div>

      {/* Ghi chú */}
      <div className="flex items-center justify-between mt-1">
        <h4 className="font-title text-title-md">Ghi chú</h4>
        <span className="font-body text-body-sm text-light-on-surface-variant">
          {noteStatus === 'saving'
            ? 'Đang lưu...'
            : noteStatus === 'saved'
              ? 'Đã lưu'
              : ''}
        </span>
      </div>
      <textarea
        rows={4}
        value={noteDraft}
        onChange={(e) => handleNoteChange(e.target.value)}
        onBlur={() => {
          if (noteTimerRef.current) window.clearTimeout(noteTimerRef.current);
          persistNote(noteDraft);
        }}
        aria-label="Ghi chú môn học"
        placeholder="Lỗi hay sai, công thức, việc cần làm lần sau (tự lưu)"
        className="rounded-sm border-light-outline-variant text-body-sm w-full"
      />

      <PhotoLightbox photo={lightboxPhoto} onClose={() => setLightboxPhoto(null)} />
    </div>
  );

  if (defaultOpen) {
    return <div className="text-body-sm">{content}</div>;
  }

  return (
    <details className="px-gutter-md py-gutter-xs text-body-sm">
      <summary className="cursor-pointer text-light-primary select-none">
        Link ({sessionResources.length}), ảnh ({sessionPhotos.length}) và ghi chú
      </summary>
      {content}
    </details>
  );
}
