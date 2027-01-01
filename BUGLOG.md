# Task 2: Booking Engine Bug Fixes

## Bug log

| # | Complaint(s) | Symptom (what people saw) | Root cause (file, function, why it was wrong) | Fix | Test that proves it |
| --- | --- | --- | --- | --- | --- |
| 1 | C1, C8 | Multiple customers could book the same slot. | `src/holds.js`: Hold creation and booking confirmation did not have sufficient atomic database protection. | Added transactions and database-level unique indexes to prevent duplicate holds and bookings. | `test/holds.test.js`: "twenty people press Hold on the same slot at the same moment: exactly one wins" |
| 2 | C2 | The 11 pm slot was missing on Friday and Saturday at Vijay Nagar. | `src/slots.js`: `openHours()` did not correctly apply the late closing hours. | Applied the venue's late closing schedule to include the 23:00 slot on Friday and Saturday. | "VN-C1 on a Saturday also has the late 23:00 slot" |
| 3 | C3 | A 5 pm cricket slot was charged Rs 800 instead of Rs 1,400. | `src/pricing.js`: The peak-hour boundary was incorrect. | Corrected peak pricing to begin at 17:00. | "weekday box cricket: off-peak before 17:00, peak from 17:00" |
| 4 | C4 | Weekend prices were applied to incorrect days on servers in different timezones. | `src/pricing.js`: Weekday calculation depended on the server's local timezone. | Used UTC weekday calculation for the calendar date to determine the correct weekend surcharge. | "a Monday is not a weekend"; "Saturday adds Rs 200 to every slot" |
| 5 | C4 | Special dates did not receive the required surcharge. | `src/pricing.js`: Special-date lookup did not correctly match the date entries. | Corrected the date lookup using `some()` and applied the surcharge only once when a special date was also a weekend. | "a special date on a weekday adds Rs 200"; "a special date that is also a weekend adds Rs 200 only once" |
| 6 | C5 | Valid Indian mobile numbers containing +91 were rejected. | `src/phone.js`: `normalisePhone()` did not correctly handle supported phone number formats. | Normalized spaces, hyphens, country codes and leading zeroes before validating the 10-digit mobile number. | `test/holds.test.js`: "one phone number may hold at most 2 slots at a time, however it is written" |
| 7 | C6 | Expired holds continued to block slots. | `src/slots.js` and `src/holds.js`: Expired active holds were treated as occupied slots. | Excluded expired holds from grid availability and cleared expired holds before creating new ones. | `test/holds.test.js`: "when a hold expires, the slot is free again" |
| 8 | C7 | Customers could not hold new slots even after their previous holds expired. | `src/holds.js`: `createHold()` counted expired holds towards the two-hold limit. | Cleared expired holds before counting active holds for the normalized phone number. | `test/my-rules.test.js`: "expired holds free up the two-hold limit for a phone number" |
| 9 | C8 | Customers could confirm expired holds. | `src/holds.js`: `confirmHold()` did not correctly enforce the hold expiry boundary. | Rejected expired holds with 410 HOLD_EXPIRED at or after the expiry time. | `test/holds.test.js`: "confirming at or after expiry gives 410 HOLD_EXPIRED" |
| 10 | C8 | Repeated confirmation generated multiple booking references. | `src/holds.js`: `confirmHold()` did not safely handle repeated confirmation requests. | Returned the existing booking reference for confirmed holds and added a unique booking constraint for each hold. | `test/holds.test.js`: "confirming twice returns the same booking (safe to retry)" |
| 11 | C9 | Prices stored in paise were displayed as rupees. | `format.js`: Currency formatting did not correctly convert paise into rupees. | Divided paise by 100 and used Indian currency grouping. | "paise are shown as rupees"; "large amounts use Indian grouping (lakh and crore)" |
| 12 | C10 | Slots that had already started could still be booked on servers outside India. | `src/slots.js`: `slotStartMs()` did not consistently interpret slot start times in IST. | Used the explicit +05:30 timezone offset and enforced the 60-minute minimum booking notice. | `test/holds.test.js`: "a slot that has already started cannot be held"; `test/my-rules.test.js`: "a slot can be held exactly 60 minutes before its start" |
| 13 | C6, C8 (related edge case) | Automatically expired holds and manually released holds could return incorrect confirmation errors. | `src/holds.js`: Expired and manually released holds were not distinguished consistently. | Added an expiry indicator to preserve the difference between HOLD_EXPIRED and HOLD_RELEASED. | `test/my-rules.test.js`: "a manually released hold returns HOLD_RELEASED even after its expiry time"; "an expired hold cannot be confirmed after another customer claims the slot" |

## The migration I added

### 002_prevent_double_booking.sql

This migration creates three unique indexes:

- `unique_occupied_slot`: Prevents multiple active or confirmed holds for the same slot.
- `unique_booking_slot`: Prevents multiple bookings for the same slot.
- `unique_booking_hold`: Prevents repeated bookings for the same hold.

A JavaScript check alone is insufficient because two requests or separate server instances may check availability at the same time. Database constraints and transactions protect the shared database and prevent conflicting records from being inserted.

### 003_track_expired_holds.sql

This migration adds an `expired` column to the holds table. It distinguishes automatically expired holds from manually released holds while preserving the existing database constraints.

## Replay results

- Self-check day 2026-11-28: Every response matches what was expected.
- Self-check fingerprint: `43ce276db1`
- Proof day 2026-12-05: `fingerprint c81cc53bd3`

The proof-day summary was generated successfully and is subject to reviewer verification.

## Test results

| Metric | Before fixes | After fixes |
| --- | --- | --- |
| Total tests | 39 | 44 |
| Passed | 22 | 44 |
| Failed | 17 | 0 |
| Pass percentage | 56.41% | 100% |

- Original test failures resolved: 17
- Additional regression tests: 5
- New test failures: 0

The initial results were verified by running npm test on a fresh, unmodified copy of the starter project.

## One thing I learned

I learned that a booking engine must handle timezones, pricing, hold expiry and simultaneous booking requests carefully. I also understood the importance of database constraints, transactions and automated testing in preventing duplicate bookings and maintaining reliable application behavior.
