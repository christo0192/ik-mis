/**
 * Run a query that throws on failure and hand back its result or the error,
 * so a page can show "could not read this" in place of one section instead of
 * failing whole. Used for the market research queries, which throw rather than
 * returning `{ rows, error }`.
 */
export async function attempt<T>(
  run: () => Promise<T>,
  fallback: T,
): Promise<{ value: T; error: string | null }> {
  try {
    return { value: await run(), error: null };
  } catch (err) {
    return { value: fallback, error: err instanceof Error ? err.message : String(err) };
  }
}

/** The first error among several attempts, or null when all of them succeeded. */
export function firstError(...results: Array<{ error: string | null }>): string | null {
  return results.find((r) => r.error)?.error ?? null;
}
