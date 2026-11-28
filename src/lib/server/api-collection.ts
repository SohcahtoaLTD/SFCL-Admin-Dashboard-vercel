import 'server-only';

export async function readApiCollection<T>(response: Response, label: string): Promise<T[]> {
  if (!response.ok) {
    throw new Error(`Unable to load ${label}. Please try again.`);
  }

  let value: unknown;
  try {
    value = await response.json();
  } catch {
    throw new Error(`Unable to load ${label}. Please try again.`);
  }

  for (let depth = 0; depth < 4; depth += 1) {
    if (Array.isArray(value)) return value as T[];
    if (!value || typeof value !== 'object') break;
    const object = value as Record<string, unknown>;
    const collection = object.items ?? object.results ?? object.users ?? object.transactions;
    if (Array.isArray(collection)) return collection as T[];
    value = object.data;
  }

  throw new Error(`Unable to load ${label}. Please try again.`);
}
