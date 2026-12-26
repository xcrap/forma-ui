export function retry<T>(load: () => Promise<T>): () => Promise<T>;
