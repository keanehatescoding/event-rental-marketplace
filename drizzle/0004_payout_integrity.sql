-- The unique constraint must exist before the composite foreign key that
-- references it (drizzle-kit emits them in the opposite order). The FK and
-- CHECK are added NOT VALID so existing rows are not scanned under a
-- table-blocking lock; scripts/migrate.ts validates them after this
-- migration commits (see VALIDATE CONSTRAINT steps there).
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_id_vendor_unique" UNIQUE("id","vendor_id");--> statement-breakpoint
ALTER TABLE "payouts" ADD CONSTRAINT "payouts_booking_vendor_fk" FOREIGN KEY ("booking_id","vendor_id") REFERENCES "public"."bookings"("id","vendor_id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "payouts" ADD CONSTRAINT "payouts_paid_has_paid_at" CHECK ("payouts"."status" <> 'paid' OR "payouts"."paid_at" IS NOT NULL) NOT VALID;
