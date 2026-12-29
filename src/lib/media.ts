export const MAX_IMAGE_SIDE = 1600;
export const JPEG_QUALITY = 0.8;
export const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export interface CompressedPhotoResult {
  blob: Blob;
  width: number;
  height: number;
}

/**
 * Resize image so longest side <= 1600px and encode as high-clarity JPEG (quality 0.8).
 * Uses high-quality canvas downsampling and integer dimensions for crisp text/diagrams.
 */
export async function compressImageForUpload(file: File | Blob): Promise<CompressedPhotoResult> {
  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    bitmap = await createImageBitmap(file);
  }

  try {
    const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Trình duyệt không hỗ trợ xử lý ảnh.');
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, width, height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => {
          if (b) resolve(b);
          else reject(new Error('Không thể nén ảnh sang JPEG.'));
        },
        'image/jpeg',
        JPEG_QUALITY,
      );
    });

    if (blob.size > MAX_FILE_BYTES) {
      throw new Error('Ảnh sau khi nén vẫn vượt quá 10 MB.');
    }

    return { blob, width, height };
  } finally {
    bitmap.close();
  }
}

export function sanitizeStorageFileName(originalName: string): string {
  const dotIdx = originalName.lastIndexOf('.');
  const base = dotIdx > 0 ? originalName.slice(0, dotIdx) : originalName;
  const ext = dotIdx > 0 ? originalName.slice(dotIdx).toLowerCase().replace(/[^a-z0-9.]/g, '') : '';
  const cleanBase = base
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${cleanBase || 'file'}${ext}`;
}

export function formatFileSize(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return '';
  const kb = Math.max(1, Math.round(bytes / 1024));
  return kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`;
}
