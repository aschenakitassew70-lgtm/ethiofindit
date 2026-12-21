export interface CompressedImageResult {
  file: File;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
  mimeType: 'image/webp' | 'image/jpeg';
  savedPct: number;
}

export interface CompressionOptions {
  maxDimension?: number;
  targetMaxBytes?: number;
  initialQuality?: number;
  minQuality?: number;
}

const DEFAULT_MAX_DIMENSION = 1280;
const DEFAULT_TARGET_MAX_BYTES = 320 * 1024; // ~320 KB ideal for Ethiopian 3G/4G
const DEFAULT_INITIAL_QUALITY = 0.78;
const DEFAULT_MIN_QUALITY = 0.48;

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), mimeType, quality);
    } catch {
      resolve(null);
    }
  });
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`Unable to decode image "${file.name}". Please upload a valid JPG, PNG, or WebP photo.`));
    };
    img.src = objectUrl;
  });
}

/**
 * Compresses and resizes a listing photo on the client side using HTML5 Canvas
 * so uploads stay fast and reliable on congested 3G/4G mobile connections.
 */
export async function compressListingImage(
  file: File,
  options: CompressionOptions = {},
): Promise<CompressedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error(`"${file.name}" is not a supported image file.`);
  }
  if (file.size > 20 * 1024 * 1024) {
    throw new Error(`"${file.name}" is too large (max 20 MB source photo).`);
  }

  const maxDimension = options.maxDimension ?? DEFAULT_MAX_DIMENSION;
  const targetMaxBytes = options.targetMaxBytes ?? DEFAULT_TARGET_MAX_BYTES;
  const initialQuality = options.initialQuality ?? DEFAULT_INITIAL_QUALITY;
  const minQuality = options.minQuality ?? DEFAULT_MIN_QUALITY;

  const img = await loadImageFromFile(file);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;

  let targetW = srcW;
  let targetH = srcH;
  if (Math.max(srcW, srcH) > maxDimension) {
    const scale = maxDimension / Math.max(srcW, srcH);
    targetW = Math.max(1, Math.round(srcW * scale));
    targetH = Math.max(1, Math.round(srcH * scale));
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image compression canvas is unavailable on this browser.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  // Clean white backdrop in case a transparent PNG is converted to JPEG
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  // Prefer WebP for smaller payloads; fall back to JPEG if browser cannot encode WebP
  const webpProbe = await canvasToBlob(canvas, 'image/webp', initialQuality);
  const mimeType: 'image/webp' | 'image/jpeg' =
    webpProbe && webpProbe.type === 'image/webp' ? 'image/webp' : 'image/jpeg';

  let bestBlob: Blob | null =
    mimeType === 'image/webp' ? webpProbe : await canvasToBlob(canvas, 'image/jpeg', initialQuality);

  let quality = initialQuality;
  while (bestBlob && bestBlob.size > targetMaxBytes && quality > minQuality) {
    quality = Math.max(minQuality, Number((quality - 0.1).toFixed(2)));
    const nextBlob = await canvasToBlob(canvas, mimeType, quality);
    if (nextBlob) bestBlob = nextBlob;
  }

  // One more resize pass if a very dense photo is still above 450 KB
  if (bestBlob && bestBlob.size > 450 * 1024 && Math.max(targetW, targetH) > 900) {
    const shrink = 900 / Math.max(targetW, targetH);
    canvas.width = Math.max(1, Math.round(targetW * shrink));
    canvas.height = Math.max(1, Math.round(targetH * shrink));
    const sCtx = canvas.getContext('2d');
    if (sCtx) {
      sCtx.fillStyle = '#FFFFFF';
      sCtx.fillRect(0, 0, canvas.width, canvas.height);
      sCtx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const smallerBlob = await canvasToBlob(canvas, mimeType, minQuality);
      if (smallerBlob && smallerBlob.size < bestBlob.size) {
        bestBlob = smallerBlob;
        targetW = canvas.width;
        targetH = canvas.height;
      }
    }
  }

  if (!bestBlob) {
    throw new Error(`Could not compress "${file.name}". Try another photo.`);
  }

  const ext = mimeType === 'image/webp' ? 'webp' : 'jpg';
  const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48) || 'photo';
  const compressedFile = new File([bestBlob], `${baseName}.${ext}`, {
    type: mimeType,
    lastModified: Date.now(),
  });

  const savedPct =
    file.size > 0 ? Math.max(0, Math.round(((file.size - compressedFile.size) / file.size) * 100)) : 0;

  return {
    file: compressedFile,
    originalBytes: file.size,
    compressedBytes: compressedFile.size,
    width: targetW,
    height: targetH,
    mimeType,
    savedPct,
  };
}

export function formatFileSizeKb(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
