ALTER TABLE appointments ADD COLUMN room_id uuid NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE payments DROP CONSTRAINT payments_method_check;
ALTER TABLE payments ADD CONSTRAINT payments_method_check CHECK(method IN ('cash','transfer','online'));
ALTER TABLE payments ALTER COLUMN recorded_by DROP NOT NULL;
ALTER TABLE payments ADD COLUMN external_ref text UNIQUE;
