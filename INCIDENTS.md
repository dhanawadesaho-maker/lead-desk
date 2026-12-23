# Incident Report

## Incident 1: Incorrect Daily Summary Time Window

### Investigation
I inspected the daily summary logic in `server/lib/digest.js` and checked the database timestamp format in the SQL migrations.

### Root Cause
The start boundary depended on the runtime's local timezone, while the end boundary explicitly used IST. In a UTC runtime, this excluded the first 5 hours and 30 minutes of the intended IST day.

### Fix
Added the explicit `+05:30` timezone offset to the start boundary.

### Testing
Added a regression test for IST date boundaries and an integration test covering early-morning, late-night, and next-day leads.

### Result
The boundary regression test failed before the fix and passed afterward. All six tests passed after the fix.

### Limitation
The timezone-dependent boundary error was reproduced, but the specific reported late-night omission under the stated IST production environment has not yet been reproduced.