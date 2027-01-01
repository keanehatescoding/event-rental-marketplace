#!/usr/bin/env tsx
/**
 * Database migration script for Drizzle ORM
 * Run with: npm run db:migrate
 */

import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

/**
 * CHECK and FOREIGN KEY constraints added with NOT VALID by drizzle/0001,
 * 0002, 0003 and 0004. They are enforced on new/updated rows immediately,
 * but existing rows are only scanned by the VALIDATE CONSTRAINT step below.
 */
const CHECK_CONSTRAINTS = [
  { table: "vendors", constraint: "vendors_delivery_radius_non_negative" },
  { table: "items", constraint: "items_amounts_non_negative" },
  { table: "events", constraint: "events_valid_dates_and_guest_count" },
  { table: "bookings", constraint: "bookings_amounts_valid" },
  { table: "bookings", constraint: "bookings_date_range" },
  { table: "booking_items", constraint: "booking_items_amounts_valid" },
  { table: "inspections", constraint: "inspections_withhold_non_negative" },
  { table: "inspections", constraint: "inspections_kind_valid" },
  { table: "payouts", constraint: "payouts_amounts_non_negative" },
  { table: "payouts", constraint: "payouts_paid_has_paid_at" },
  { table: "payouts", constraint: "payouts_booking_vendor_fk" },
] as const;

type ConstraintRow = {
  table_name: string;
  constraint_name: string;
  validated: boolean;
};

/**
 * Validate the NOT VALID constraints in separate transactions.
 *
 * Adding a CHECK constraint without NOT VALID scans the whole table while
 * holding an ACCESS EXCLUSIVE lock (no reads or writes) until commit, and
 * the Drizzle migrator runs all pending migrations in a single transaction,
 * so every earlier table would stay locked for the whole run. The 0001/0002
 * migrations therefore add the constraints NOT VALID (metadata only), and
 * the scans happen here, after migrate() has committed: each statement
 * below is its own autocommit transaction and VALIDATE CONSTRAINT takes
 * only a SHARE UPDATE EXCLUSIVE lock, which allows concurrent reads and
 * writes while it scans. Already-validated constraints are skipped, so
 * re-running this script after a partial failure resumes where it stopped.
 */
async function validateCheckConstraints(pool: Pool): Promise<void> {
  const names = CHECK_CONSTRAINTS.map(({ constraint }) => constraint);
  const { rows } = await pool.query<ConstraintRow>(
    `SELECT rel.relname AS table_name,
            con.conname AS constraint_name,
            con.convalidated AS validated
       FROM pg_constraint AS con
       JOIN pg_class AS rel ON rel.oid = con.conrelid
       JOIN pg_namespace AS nsp ON nsp.oid = rel.relnamespace
      WHERE nsp.nspname = 'public'
        AND con.contype IN ('c', 'f')
        AND con.conname = ANY($1::text[])`,
    [names],
  );

  // Only ever interpolate identifiers from CHECK_CONSTRAINTS above; a
  // catalog row must match one of those pairs exactly to be acted on.
  const found = new Map<string, ConstraintRow>();
  for (const row of rows) {
    const allowed = CHECK_CONSTRAINTS.some(
      ({ table, constraint }) => table === row.table_name && constraint === row.constraint_name,
    );
    if (allowed) {
      found.set(`${row.table_name}.${row.constraint_name}`, row);
    }
  }

  const missing = CHECK_CONSTRAINTS.filter(
    ({ table, constraint }) => !found.has(`${table}.${constraint}`),
  );
  if (missing.length > 0) {
    throw new Error(
      `Check constraints missing after migrations: ${missing
        .map(({ table, constraint }) => `${table}.${constraint}`)
        .join(", ")}`,
    );
  }

  for (const { table, constraint } of CHECK_CONSTRAINTS) {
    const row = found.get(`${table}.${constraint}`)!;
    if (row.validated) {
      continue;
    }
    console.log(`Validating check constraint ${table}.${constraint}...`);
    await pool.query(`ALTER TABLE "${table}" VALIDATE CONSTRAINT "${constraint}"`);
  }
}

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error("Error: DATABASE_URL environment variable is required");
    process.exit(1);
  }
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000 });
  const db = drizzle({ client: pool });

  console.log("Running migrations...");
  await migrate(db, { migrationsFolder: "./drizzle" });
  // migrate() committed the migration transaction before returning, so the
  // validations below run in their own transactions, releasing each
  // table's lock as soon as its scan completes.
  await validateCheckConstraints(pool);
  console.log("Migrations complete");
  process.exit(0);
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
