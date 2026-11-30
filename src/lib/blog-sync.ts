// Tiny client-side channel so every part of the app (navigation panel,
// editor) reloads blog data after any change, and stays consistent without a refresh.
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
