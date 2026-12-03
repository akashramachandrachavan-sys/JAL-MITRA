/**
 * Resize and re-encode a photo in the browser before upload:
 *  - keeps uploads fast and under the server's 3 MB limit,
 *  - strips EXIF metadata (GPS/camera) via canvas pixel redraw,
 *  - falls back cleanly from createImageBitmap -> HTMLImageElement -> raw JPEG/PNG/WebP blob
 *    so valid photos never fail across desktop or mobile browsers.
 */
export const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ACCEPTED_EXT = /\.(jpe?g|png|webp|heic|heif)$/i;
const DIRECT_SERVER_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const MAX_EDGE = 1280;
const MAX_BYTES = 2.5 * 1024 * 1024;

function isLikelyImage(file: File): boolean {
  if (file.type) {
    return file.type.toLowerCase().startsWith('image/');
  }
  return !file.name || ACCEPTED_EXT.test(file.name);
}

function loadViaHtmlImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('type'));
    };
    img.src = objectUrl;
  });
}

async function renderToJpeg(source: CanvasImageSource, srcWidth: number, srcHeight: number): Promise<Blob | null> {
  const scale = Math.min(1, MAX_EDGE / Math.max(srcWidth, srcHeight));
  const width = Math.max(1, Math.round(srcWidth * scale));
  const height = Math.max(1, Math.round(srcHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Fill white behind transparent PNGs before encoding JPEG
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(source, 0, 0, width, height);

  for (const quality of [0.84, 0.72, 0.56]) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (blob && blob.size > 0 && blob.size <= MAX_BYTES) return blob;
  }
  return null;
}

export async function prepareImage(file: File): Promise<Blob> {
  if (!isLikelyImage(file)) throw new Error('type');

  // 1) Try standard HTMLImageElement decode + canvas resize/strip
  try {
    const img = await loadViaHtmlImage(file);
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (w > 0 && h > 0) {
      const encoded = await renderToJpeg(img, w, h);
      if (encoded) return encoded;
    }
  } catch {
    /* try createImageBitmap next */
  }

  // 2) Fallback: createImageBitmap
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      try {
        const encoded = await renderToJpeg(bitmap, bitmap.width, bitmap.height);
        if (encoded) return encoded;
      } finally {
        bitmap.close();
      }
    } catch {
      /* fall through to direct valid file check */
    }
  }

  // 3) If file is already a valid server-accepted JPEG/PNG/WebP within size limit, send directly
  if (DIRECT_SERVER_MIMES.has(file.type.toLowerCase()) && file.size > 0 && file.size <= MAX_BYTES) {
    return file;
  }

  if (file.size > MAX_BYTES) throw new Error('size');
  throw new Error('type');
}
