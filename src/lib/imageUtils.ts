export const ACCEPTED_IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
] as const;

export const ACCEPT_ATTR = ACCEPTED_IMAGE_TYPES.join(",");

/** Максимальная ширина картинки при вставке — ширина текстовой области листа A4 (794 − 2×96). */
export const MAX_INSERT_WIDTH = 602;

export function isImageFile(file: File): boolean {
  return (ACCEPTED_IMAGE_TYPES as readonly string[]).includes(file.type);
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error ?? new Error("Не удалось прочитать файл"));
    reader.readAsDataURL(file);
  });
}

export interface ImageSize {
  width: number;
  height: number;
}

export function loadImageSize(src: string): Promise<ImageSize> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error("Не удалось загрузить изображение"));
    img.src = src;
  });
}

/** Вписывает размер в максимальную ширину, сохраняя пропорции. */
export function fitWidth(size: ImageSize, maxWidth: number): ImageSize {
  if (size.width <= maxWidth) return size;
  const ratio = maxWidth / size.width;
  return {
    width: Math.round(maxWidth),
    height: Math.round(size.height * ratio),
  };
}

/** Декодирует data URL в байты для docx. */
export function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(",")[1] ?? "";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Тип картинки для docx: "png" | "jpg" | "gif" | "bmp". WebP не поддерживается Word, конвертируем в PNG. */
export function dataUrlMime(dataUrl: string): string {
  const m = dataUrl.match(/^data:([^;]+);/);
  return m ? m[1] : "image/png";
}