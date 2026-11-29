/**
 * Resize and re-encode a photo in the browser before upload.
 *  - keeps uploads small for slow rural connections,
 *  - strips EXIF metadata (including GPS and device info) because the canvas redraws pixels only.
 *  - accepts mobile camera files where `file.type` is empty or HEIC/HEIF when decodable by the browser.
 * Returns a JPEG blob under the server's 3 MB limit.
 */
export const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
const ACCEPTED_EXT = /\.(jpe?g|png|webp|heic|heif)$/i;
const MAX_EDGE = 1280;
const MAX_BYTES = 2.5 * 1024 * 1024;

function isLikelyImage(file: File): boolean {
  if (file.type) {
    if (ACCEPTED_TYPES.includes(file.type.toLowerCase())) return true;
    if (file.type.toLowerCase().startsWith('image/')) return true;
    return false;
  }
  // Some Android WebViews / camera pickers leave `file.type` blank; fall back to extension or let decode decide.
  return !file.name || ACCEPTED_EXT.test(file.name);
}

export async function prepareImage(file: File): Promise<Blob> {
  if (!isLikelyImage(file)) throw new Error('type');

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error('type');
  }

  try {
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas');
    ctx.drawImage(bitmap, 0, 0, width, height);

    for (const quality of [0.82, 0.7, 0.55]) {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
      if (blob && blob.size <= MAX_BYTES) return blob;
    }
    throw new Error('size');
  } finally {
    bitmap.close();
  }
}
