interface CloudinaryUploadResult {
  secure_url: string;
  public_id: string;
  bytes: number;
}

export function isCloudinaryUrl(value: string): boolean {
  return /^https:\/\/res\.cloudinary\.com\//i.test(value);
}

export async function uploadImageToCloudinary(
  blob: Blob,
  userId: string,
): Promise<CloudinaryUploadResult> {
  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME?.trim();
  const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET?.trim();

  if (!cloudName || !uploadPreset) {
    throw new Error('Chưa cấu hình Cloudinary trong file .env.');
  }

  const formData = new FormData();
  formData.append('file', blob, 'photo.jpg');
  formData.append('upload_preset', uploadPreset);
  formData.append('folder', `myflow/${userId}/photos`);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
    {
      method: 'POST',
      body: formData,
    },
  );

  const result = (await response.json()) as CloudinaryUploadResult & { error?: { message?: string } };
  if (!response.ok) {
    throw new Error(result.error?.message || 'Không tải ảnh lên Cloudinary được.');
  }
  if (!result.secure_url) {
    throw new Error('Cloudinary không trả về liên kết ảnh.');
  }

  return result;
}
