export function normalizeData<T>(value: T | { data?: T }): T {
  if (value && typeof value === 'object' && 'data' in value && value.data !== undefined) return value.data as T;
  return value as T;
}
