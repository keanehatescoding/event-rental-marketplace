/**
 * Money math for rentals. All amounts are integer KES.
 *
 * A line is priced per day: `pricePerDayKes * quantity * days`. A booking's
 * subtotal is the sum of its lines, and the total charged to the renter adds
 * delivery and the (refundable) damage deposit on top.
 *
 * Every input must be a non-negative integer: these values land in integer
 * database columns, so a negative or fractional amount reaching here (for
 * example a price read back from `items.price_per_day_kes` through a legacy
 * or direct write) would otherwise produce a negative or fractional charge
 * instead of failing loudly. The schema's CHECK constraints are a backstop
 * at rest; this validation fails fast with a named RangeError before a
 * charge is ever computed.
 */

function assertNonNegativeIntegerKes(value: number, name: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative integer, got ${value}`);
  }
}

function assertSafeIntegerResult(value: number, name: string): number {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`${name} exceeds the safe integer range`);
  }
  return value;
}

export function lineSubtotalKes(
  pricePerDayKes: number,
  quantity: number,
  days: number,
): number {
  assertNonNegativeIntegerKes(pricePerDayKes, "pricePerDayKes");
  assertNonNegativeIntegerKes(quantity, "quantity");
  assertNonNegativeIntegerKes(days, "days");
  return assertSafeIntegerResult(
    pricePerDayKes * quantity * days,
    "line subtotal",
  );
}

export function bookingSubtotalKes(lines: { subtotalKes: number }[]): number {
  for (const line of lines) {
    assertNonNegativeIntegerKes(line.subtotalKes, "line subtotalKes");
  }
  return assertSafeIntegerResult(
    lines.reduce((sum, line) => sum + line.subtotalKes, 0),
    "booking subtotal",
  );
}

export function bookingTotalKes(
  subtotalKes: number,
  deliveryKes: number,
  depositKes: number,
): number {
  assertNonNegativeIntegerKes(subtotalKes, "subtotalKes");
  assertNonNegativeIntegerKes(deliveryKes, "deliveryKes");
  assertNonNegativeIntegerKes(depositKes, "depositKes");
  return assertSafeIntegerResult(
    subtotalKes + deliveryKes + depositKes,
    "booking total",
  );
}

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Inclusive number of rental days between two `YYYY-MM-DD` dates, matching
 * how bookings store `starts_on`/`ends_on` date columns: a booking from
 * 2026-01-01 to 2026-01-03 is rented (and charged) for 3 days.
 *
 * Computed in UTC so daylight-saving changes cannot shift the count.
 */
export function rentalDays(startsOn: string, endsOn: string): number {
  const startMs = parseIsoDateUtc(startsOn, "startsOn");
  const endMs = parseIsoDateUtc(endsOn, "endsOn");
  const days = Math.round((endMs - startMs) / 86_400_000) + 1;
  if (days < 1) {
    throw new RangeError(
      `endsOn (${endsOn}) must not be before startsOn (${startsOn})`,
    );
  }
  return days;
}

function parseIsoDateUtc(value: string, name: string): number {
  const match = ISO_DATE_RE.exec(value);
  if (!match) {
    throw new RangeError(`${name} must be a YYYY-MM-DD date, got "${value}"`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  // Date.UTC maps years 0-99 to 1900-1999, so set the full year explicitly
  // to preserve four-digit years below 0100.
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  const ms = date.getTime();
  // Date.UTC rolls impossible dates over (2026-02-30 -> 2026-03-02); reject
  // those instead of silently pricing a different range than requested.
  const parsed = new Date(ms);
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    throw new RangeError(`${name} is not a real calendar date: "${value}"`);
  }
  return ms;
}
