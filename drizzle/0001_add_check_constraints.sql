-- Add CHECK constraints as NOT VALID so existing rows are not scanned under
-- ACCESS EXCLUSIVE locks; scripts/migrate.ts validates them after this
-- migration commits (see VALIDATE CONSTRAINT steps there).
ALTER TABLE "vendors" ADD CONSTRAINT "vendors_delivery_radius_non_negative" CHECK ("vendors"."delivery_radius_km" >= 0) NOT VALID;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_amounts_non_negative" CHECK ("items"."price_per_day_kes" >= 0 AND "items"."deposit_kes" >= 0 AND "items"."quantity" >= 0) NOT VALID;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_valid_dates_and_guest_count" CHECK ("events"."ends_at" >= "events"."starts_at" AND ("events"."guest_count" IS NULL OR "events"."guest_count" >= 0)) NOT VALID;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_amounts_valid" CHECK ("bookings"."subtotal_kes" >= 0 AND "bookings"."delivery_kes" >= 0 AND "bookings"."deposit_kes" >= 0 AND "bookings"."total_kes" = "bookings"."subtotal_kes" + "bookings"."delivery_kes" + "bookings"."deposit_kes") NOT VALID;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_date_range" CHECK ("bookings"."ends_on" >= "bookings"."starts_on") NOT VALID;--> statement-breakpoint
ALTER TABLE "booking_items" ADD CONSTRAINT "booking_items_amounts_valid" CHECK ("booking_items"."quantity" >= 0 AND "booking_items"."price_per_day_kes" >= 0 AND "booking_items"."days" >= 0 AND "booking_items"."subtotal_kes" = "booking_items"."price_per_day_kes"::numeric * "booking_items"."quantity" * "booking_items"."days") NOT VALID;--> statement-breakpoint
ALTER TABLE "inspections" ADD CONSTRAINT "inspections_withhold_non_negative" CHECK ("inspections"."withhold_kes" >= 0) NOT VALID;--> statement-breakpoint
ALTER TABLE "payouts" ADD CONSTRAINT "payouts_amounts_non_negative" CHECK ("payouts"."amount_kes" >= 0 AND "payouts"."fee_kes" >= 0) NOT VALID;
