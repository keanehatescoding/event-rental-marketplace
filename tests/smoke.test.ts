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

  // booking_id and vendor_id are independent columns on payouts; only the
  // composite FK stops a payout for one vendor's booking being recorded
  // against (and paid to) a different vendor.
  it("ties each payout's vendor to its booking's vendor", () => {
    const fks = getTableConfig(schema.payouts).foreignKeys.map((fk) => {
      const ref = fk.reference();
      return {
        name: fk.getName(),
        columns: ref.columns.map((column) => column.name),
        foreignColumns: ref.foreignColumns.map((column) => column.name),
      };
    });
    expect(fks).toContainEqual({
      name: "payouts_booking_vendor_fk",
      columns: ["booking_id", "vendor_id"],
      foreignColumns: ["id", "vendor_id"],
    });
    expect(
      getTableConfig(schema.bookings).uniqueConstraints.map((u) => u.getName()),
    ).toContain("bookings_id_vendor_unique");

    const migrationSql = readFileSync(
      join(process.cwd(), "drizzle", "0004_payout_integrity.sql"),
      "utf8",
    );
    // Postgres rejects an FK whose target columns have no unique constraint
    // yet, so the unique constraint must be created first.
    const uniqueAt = migrationSql.indexOf('"bookings_id_vendor_unique" UNIQUE');
    const fkAt = migrationSql.indexOf('"payouts_booking_vendor_fk" FOREIGN KEY');
    expect(uniqueAt).toBeGreaterThanOrEqual(0);
    expect(fkAt).toBeGreaterThan(uniqueAt);
  });

  // A constraint added NOT VALID is never checked against existing rows
  // unless scripts/migrate.ts later runs VALIDATE CONSTRAINT for it.
  it("validates every NOT VALID constraint after migrating", () => {
    const drizzleDir = join(process.cwd(), "drizzle");
    const notValid = readdirSync(drizzleDir)
      .filter((file) => file.endsWith(".sql"))
      .flatMap((file) =>
        [
          ...readFileSync(join(drizzleDir, file), "utf8").matchAll(
            /ADD CONSTRAINT "([^"]+)"[^;]*NOT VALID/g,
          ),
        ].map((match) => match[1]),
      );
    expect(notValid.length).toBeGreaterThan(0);

    const migrateScript = readFileSync(
      join(process.cwd(), "scripts", "migrate.ts"),
      "utf8",
    );
    // Read only the entries of CHECK_CONSTRAINTS, with comments removed, so a
    // name mentioned elsewhere in the script doesn't count. The script can't
    // be imported: it runs the migration on load.
    const arrayBody = migrateScript.match(
      /const CHECK_CONSTRAINTS = \[([\s\S]*?)\] as const;/,
    )?.[1];
    expect(arrayBody).toBeDefined();
    const validated = [
      ...arrayBody!
        .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
        .matchAll(/constraint: "([^"]+)"/g),
    ].map((match) => match[1]);
    expect(validated).toEqual(expect.arrayContaining([...new Set(notValid)]));
  });
});
