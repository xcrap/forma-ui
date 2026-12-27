/** The browser colors a bar by the same rules; a ring is drawn by hand and has to be told. */
export function levelOf(value: number, low: number, high: number, optimum: number) {
  if (optimum < low) return value <= low ? undefined : value <= high ? 'warning' : 'danger';
  if (optimum > high) return value >= high ? undefined : value >= low ? 'warning' : 'danger';
  return value < low || value > high ? 'warning' : undefined;
}
