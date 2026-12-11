/**
 * Formats stored base64 or data URL thumbnails for web <img> rendering.
 * Compatible with both raw Android Base64 strings and Web Data URLs.
 */
export function formatBase64ImageSrc(raw?: string | null): string | null {
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();
  if (trimmed.startsWith('data:image/') || trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  return `data:image/jpeg;base64,${trimmed}`;
}

/**
 * Compresses an uploaded image file on an offscreen canvas into a raw JPEG base64 string
 * guaranteed to stay safely below the 140,000-character Firestore security rule limit.
 */
export async function compressImageToBase64(file: File, maxChars = 110000): Promise<string> {
  const imageUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('Could not read the selected image file.'));
      element.src = imageUrl;
    });

    let maxDim = 560;
    let quality = 0.78;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas rendering is unavailable in this browser.');
    }

    for (let attempt = 0; attempt < 6; attempt += 1) {
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const targetWidth = Math.max(1, Math.round(img.width * scale));
      const targetHeight = Math.max(1, Math.round(img.height * scale));
      canvas.width = targetWidth;
      canvas.height = targetHeight;

      ctx.clearRect(0, 0, targetWidth, targetHeight);
      ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      const rawBase64 = dataUrl.includes('base64,') ? dataUrl.split('base64,')[1] : dataUrl;

      if (rawBase64.length <= maxChars) {
        return rawBase64;
      }

      maxDim = Math.round(maxDim * 0.78);
      quality = Math.max(0.42, quality - 0.1);
    }

    throw new Error('Image is too complex to compress below the database size limit. Please choose a smaller photo.');
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}
