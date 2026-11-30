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
