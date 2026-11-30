const listeners = new Set<() => void>();

export function notifyBlogsChanged(): void {
  listeners.forEach((listener) => listener());
}

export function onBlogsChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
