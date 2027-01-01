export function seasonFor(date: Date): number {
  const year = date.getUTCFullYear();

  return date.getUTCMonth() < 2 ? year - 1 : year;
}
