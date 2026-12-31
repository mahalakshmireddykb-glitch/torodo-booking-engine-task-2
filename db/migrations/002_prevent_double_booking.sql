-- Prevent multiple active holds or confirmed holds for the same slot.
CREATE UNIQUE INDEX unique_occupied_slot
ON holds (slot_id)
WHERE status IN ('active', 'confirmed');

-- Prevent multiple bookings for the same slot.
CREATE UNIQUE INDEX unique_booking_slot
ON bookings (slot_id);

-- Prevent repeated bookings for the same hold.
CREATE UNIQUE INDEX unique_booking_hold
ON bookings (hold_id);