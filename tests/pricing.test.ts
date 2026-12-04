import { describe, expect, it } from "vitest";
import {
  bookingSubtotalKes,
  bookingTotalKes,
  lineSubtotalKes,
} from "../src/lib/pricing";

describe("lineSubtotalKes", () => {
  it("multiplies the day rate by quantity and days", () => {
    expect(lineSubtotalKes(350, 100, 3)).toBe(105_000);
  });

  it("is zero when nothing is rented", () => {
    expect(lineSubtotalKes(800, 0, 3)).toBe(0);
    expect(lineSubtotalKes(800, 15, 0)).toBe(0);
  });
});

describe("bookingSubtotalKes", () => {
  it("sums the per-line subtotals", () => {
    expect(
      bookingSubtotalKes([{ subtotalKes: 105_000 }, { subtotalKes: 36_000 }]),
    ).toBe(141_000);
  });

  it("is zero for an empty booking", () => {
    expect(bookingSubtotalKes([])).toBe(0);
  });
});

describe("bookingTotalKes", () => {
  it("adds delivery and the deposit to the subtotal", () => {
    expect(bookingTotalKes(141_000, 5_000, 5_000)).toBe(151_000);
  });

  it("treats missing delivery and deposit as zero", () => {
    expect(bookingTotalKes(141_000, 0, 0)).toBe(141_000);
  });
});