import { describe, expect, it } from "vitest";
import {
  bookingSubtotalKes,
  bookingTotalKes,
  lineSubtotalKes,
  rentalDays,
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

describe("input validation", () => {
  it("rejects negative amounts instead of issuing a credit", () => {
    expect(() => lineSubtotalKes(-350, 100, 3)).toThrow(RangeError);
    expect(() => lineSubtotalKes(350, -100, 3)).toThrow(RangeError);
    expect(() => lineSubtotalKes(350, 100, -3)).toThrow(RangeError);
    expect(() => bookingSubtotalKes([{ subtotalKes: -1 }])).toThrow(RangeError);
    expect(() => bookingTotalKes(-141_000, 5_000, 5_000)).toThrow(RangeError);
    expect(() => bookingTotalKes(141_000, -5_000, 5_000)).toThrow(RangeError);
    expect(() => bookingTotalKes(141_000, 5_000, -5_000)).toThrow(RangeError);
  });

  it("rejects fractional and non-finite amounts, which cannot go in integer KES columns", () => {
    expect(() => lineSubtotalKes(350.5, 100, 3)).toThrow(RangeError);
    expect(() => lineSubtotalKes(350, 1.5, 3)).toThrow(RangeError);
    expect(() => lineSubtotalKes(350, 100, Number.NaN)).toThrow(RangeError);
    expect(() => bookingTotalKes(141_000, Number.POSITIVE_INFINITY, 0)).toThrow(
      RangeError,
    );
  });

  it("rejects results that would overflow the safe integer range", () => {
    expect(() => lineSubtotalKes(Number.MAX_SAFE_INTEGER, 2, 1)).toThrow(
      RangeError,
    );
    expect(() => bookingTotalKes(Number.MAX_SAFE_INTEGER, 1, 0)).toThrow(
      RangeError,
    );
  });
});

describe("rentalDays", () => {
  it("counts both endpoints: a same-day rental is 1 day", () => {
    expect(rentalDays("2026-01-01", "2026-01-01")).toBe(1);
    expect(rentalDays("2026-01-01", "2026-01-03")).toBe(3);
  });

  it("spans month, leap-day and year boundaries", () => {
    expect(rentalDays("2028-02-28", "2028-03-01")).toBe(3);
    expect(rentalDays("2026-12-31", "2027-01-01")).toBe(2);
  });

  it("preserves four-digit years below 0100", () => {
    expect(rentalDays("0050-01-01", "0050-01-03")).toBe(3);
  });

  it("rejects a reversed range", () => {
    expect(() => rentalDays("2026-01-03", "2026-01-01")).toThrow(RangeError);
  });

  it("rejects malformed and impossible dates", () => {
    expect(() => rentalDays("2026-1-01", "2026-01-03")).toThrow(RangeError);
    expect(() => rentalDays("2026-01-01", "2026-02-30")).toThrow(RangeError);
    expect(() => rentalDays("", "2026-01-03")).toThrow(RangeError);
  });
});