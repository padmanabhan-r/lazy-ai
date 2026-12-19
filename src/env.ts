/** Numeric settings from the environment: a blank, missing or non-numeric value means the default, never 0 or NaN. */
export function num(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === "") return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}
