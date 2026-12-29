import { useEffect, useState } from 'react';
import type { StudyPhotoRow } from '../hooks/useStudyData';

interface PhotoLightboxProps {
  photo: StudyPhotoRow | null;
  onClose: () => void;
}

export function PhotoLightbox({ photo, onClose }: PhotoLightboxProps) {
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    setZoomed(false);
  }, [photo?.id]);

  useEffect(() => {
    if (!photo) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [photo, onClose]);

  if (!photo || !photo.signedUrl) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-photo-lightbox="true"
      aria-label={`Ảnh ngày ${photo.photo_date}`}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/80 flex flex-col items-center justify-center p-gutter-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl flex flex-wrap items-center justify-between gap-gutter-sm mb-gutter-sm text-white"
      >
        <span className="font-mono text-mono-sm">
          {photo.session_name} · {photo.photo_date.split('-').reverse().join('/')}
        </span>
        <div className="flex items-center gap-gutter-xs">
          <button
            type="button"
            onClick={() => setZoomed((z) => !z)}
            className="px-gutter-sm py-1 rounded-xs bg-white/15 hover:bg-white/25 font-label text-label-sm"
          >
            {zoomed ? 'Thu gọn vừa màn hình' : 'Phóng to nét gốc'}
          </button>
          <a
            href={photo.signedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-gutter-sm py-1 rounded-xs bg-white/15 hover:bg-white/25 font-label text-label-sm"
          >
            Mở tab mới
          </a>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng ảnh"
            className="px-gutter-sm py-1 rounded-xs bg-white/20 hover:bg-white/30 font-label text-label-sm"
          >
            Đóng ×
          </button>
        </div>
      </div>

      <div
        onClick={(e) => e.stopPropagation()}
        className={
          zoomed
            ? 'max-w-[95vw] max-h-[85vh] overflow-auto rounded-sm bg-black/40 p-1'
            : 'flex items-center justify-center'
        }
      >
        <img
          src={photo.signedUrl}
          alt={`Ảnh ngày ${photo.photo_date}`}
          onClick={() => setZoomed((z) => !z)}
          className={
            zoomed
              ? 'max-w-none cursor-zoom-out block'
              : 'max-w-[95vw] max-h-[85vh] w-auto h-auto object-contain cursor-zoom-in rounded-sm shadow-lg'
          }
        />
      </div>
    </div>
  );
}
