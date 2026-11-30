// Same idea as blog-sync: lets the canvases sidebar reload after a canvas is
// created, deleted or saved elsewhere on the page.
const listeners = new Set<() => void>();

export function notifyCanvasesChanged(): void {
  listeners.forEach((listener) => listener());
}

export function onCanvasesChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
