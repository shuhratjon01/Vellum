export const ZOOM_MIN = 50;
export const ZOOM_MAX = 200;
export const ZOOM_STEP = 10;
export const ZOOM_DEFAULT = 100;

/** Приводит значение к допустимому диапазону и кратности шагу. */
export function clampZoom(value: number): number {
  const stepped = Math.round(value / ZOOM_STEP) * ZOOM_STEP;
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, stepped));
}

export function zoomIn(value: number): number {
  return clampZoom(value + ZOOM_STEP);
}

export function zoomOut(value: number): number {
  return clampZoom(value - ZOOM_STEP);
}

/** Масштаб как множитель для CSS-переменной --zoom. */
export function zoomFactor(percent: number): number {
  return percent / 100;
}