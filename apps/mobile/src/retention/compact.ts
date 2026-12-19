/**
 * Counts made short for the top bar, where four counters share a narrow
 * phone: 1,240 points read as 1.2k. Pure, so it is tested without the app.
 */

/**
 * A whole count in at most four characters: as is below 1,000, then
 * thousands with one decimal below 10k (1.2k, 9.9k), whole thousands below
 * a million (12k, 999k), then millions the same way. Rounds down, so the
 * bar never shows more than was earned. The decimal mark follows the
 * language (a comma in Dutch).
 */
export function compactCount(value: number, decimal: string = '.'): string {
  const n = Math.max(0, Math.floor(value));
  if (n < 1000) return String(n);
  const scale = (unit: number, suffix: string) => {
    const v = n / unit;
    if (v < 10) {
      const tenths = Math.floor(v * 10);
      const whole = Math.floor(tenths / 10);
      const rest = tenths % 10;
      return `${whole}${rest ? `${decimal}${rest}` : ''}${suffix}`;
    }
    return `${Math.floor(v)}${suffix}`;
  };
  if (n < 1_000_000) return scale(1000, 'k');
  return scale(1_000_000, 'M');
}
