import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { getTableConfig } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import * as schema from "../src/db/schema";

describe("database schema", () => {
  it("exports model definitions", () => {
    expect(Object.keys(schema).length).toBeGreaterThan(0);
  });

  // The JS pricing validation only guards code paths that call it; these
  // CHECK constraints are the backstop that keeps negative KES amounts,
  // reversed date ranges and totals that don't match their parts out of
  // the database when rows are written directly (seed, admin SQL, future
  // routes that forget to validate).
  it("declares CHECK constraints for amounts and date ranges", () => {
    const checkNames = (table: Parameters<typeof getTableConfig>[0]) =>
      getTableConfig(table).checks.map((check) => check.name);

    expect(checkNames(schema.vendors)).toContain(
      "vendors_delivery_radius_non_negative",
    );
    expect(checkNames(schema.items)).toContain("items_amounts_non_negative");
    expect(checkNames(schema.events)).toContain(
      "events_valid_dates_and_guest_count",
    );
    expect(checkNames(schema.bookings)).toEqual(
      expect.arrayContaining(["bookings_amounts_valid", "bookings_date_range"]),
    );
    expect(checkNames(schema.bookingItems)).toContain(
      "booking_items_amounts_valid",
    );
    expect(checkNames(schema.inspections)).toEqual(
      expect.arrayContaining([
        "inspections_withhold_non_negative",
        "inspections_kind_valid",
      ]),
    );
    expect(checkNames(schema.payouts)).toContain(
      "payouts_amounts_non_negative",
    );
  });

  it("ships every declared CHECK constraint in the SQL migrations", () => {
    const drizzleDir = join(process.cwd(), "drizzle");
    const migrationSql = readdirSync(drizzleDir)
      .filter((file) => file.endsWith(".sql"))
      .map((file) => readFileSync(join(drizzleDir, file), "utf8"))
      .join("\n");

    for (const table of [
      schema.vendors,
      schema.items,
      schema.events,
      schema.bookings,
      schema.bookingItems,
      schema.inspections,
      schema.payouts,
    ]) {
      for (const check of getTableConfig(table).checks) {
        expect(migrationSql).toContain(`ADD CONSTRAINT "${check.name}"`);
      }
    }
  });
});
