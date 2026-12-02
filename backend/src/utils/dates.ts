const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Returns the UTC date normalized to 00:00:00.000Z for consistent DATE column lookups.
 */
export function toUtcDateOnly(date: Date = new Date()): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

/**
 * Computes the payment due date from a base date and credit days.
 * Returns null for cash sales (creditDays <= 0).
 */
export function calculateDueDate(baseDate: Date, creditDays: number): Date | null {
  if (creditDays <= 0) {
    return null;
  }
  const normalized = toUtcDateOnly(baseDate);
  return new Date(normalized.getTime() + creditDays * MS_PER_DAY);
}

/**
 * Checks whether a delivery timestamp is within the allowed return window (default 5 days).
 */
export function isWithinReturnWindow(
  deliveredAt: Date | null | undefined,
  referenceNow: Date = new Date(),
  windowDays: number = 5
): boolean {
  if (!deliveredAt) {
    return false;
  }
  const diffMs = referenceNow.getTime() - deliveredAt.getTime();
  if (diffMs < 0) {
    return false;
  }
  return diffMs <= windowDays * MS_PER_DAY;
}

export function daysElapsedSince(date: Date, referenceNow: Date = new Date()): number {
  const diffMs = Math.max(0, referenceNow.getTime() - date.getTime());
  return Math.floor(diffMs / MS_PER_DAY);
}
