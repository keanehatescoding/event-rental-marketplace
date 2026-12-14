-- Fix-forward for environments that applied an earlier revision of 0001
-- (whose booking_items check multiplied in integer arithmetic and could
-- overflow on legitimate zero-day lines): replace the constraint with the
-- ::numeric-cast expression from src/db/schema.ts. Added NOT VALID like
-- 0001; scripts/migrate.ts validates it after migrations commit.
ALTER TABLE "booking_items" DROP CONSTRAINT "booking_items_amounts_valid";--> statement-breakpoint
ALTER TABLE "booking_items" ADD CONSTRAINT "booking_items_amounts_valid" CHECK ("booking_items"."quantity" >= 0 AND "booking_items"."price_per_day_kes" >= 0 AND "booking_items"."days" >= 0 AND "booking_items"."subtotal_kes" = "booking_items"."price_per_day_kes"::numeric * "booking_items"."quantity" * "booking_items"."days") NOT VALID;
