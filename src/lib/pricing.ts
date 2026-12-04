/**
 * Money math for rentals. All amounts are integer KES.
 *
 * A line is priced per day: `pricePerDayKes * quantity * days`. A booking's
 * subtotal is the sum of its lines, and the total charged to the renter adds
 * delivery and the (refundable) damage deposit on top.
 */

export function lineSubtotalKes(
  pricePerDayKes: number,
  quantity: number,
  days: number,
): number {
  return pricePerDayKes * quantity * days;
}

export function bookingSubtotalKes(lines: { subtotalKes: number }[]): number {
  return lines.reduce((sum, line) => sum + line.subtotalKes, 0);
}

export function bookingTotalKes(
  subtotalKes: number,
  deliveryKes: number,
  depositKes: number,
): number {
  return subtotalKes + deliveryKes + depositKes;
}