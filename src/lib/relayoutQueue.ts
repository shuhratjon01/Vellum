/**
 * Пересчёт страниц не выполняется на каждое нажатие.
 * Несколько запросов подряд схлопываются в один пересчёт на следующем кадре.
 */
export function createRelayoutQueue(run: () => void): {
  request: () => void;
  flush: () => void;
  cancel: () => void;
} {
  let frame = 0;

  const flush = () => {
    if (frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    run();
  };

  const request = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      run();
    });
  };

  const cancel = () => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  };

  return { request, flush, cancel };
}
