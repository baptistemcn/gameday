/**
 * Season a date belongs to. A season ends in February, so January and February count
 * toward the previous year.
 */
export function seasonFor(date: Date): number {
  const year = date.getUTCFullYear();
  return date.getUTCMonth() < 2 ? year - 1 : year;
}
