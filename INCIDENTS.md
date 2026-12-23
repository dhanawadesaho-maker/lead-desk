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
## Incident 2: Dashboard Counter Resets to Zero

### Investigation
I inspected the /api/stats endpoint and found that the dashboard counter was stored in server memory.

### Root Cause
The leadsToday and counterDay variables were maintained in temporary server memory. Server restarts or new AWS Lambda instances could reset the counter to zero despite existing database records.

### Fix
Removed the in-memory counter and replaced it with a SQL COUNT(*) query using the current day's IST date boundaries.

### Testing
Added test/stats.test.js to verify that existing leads for today are counted correctly and previous-day leads are excluded.

### Result
Before fix: Expected 2, received 0 - FAILED.
After fix: Expected 2, received 2 - PASSED.
All seven automated tests passed.

### Limitation
Midnight rollover and live AWS Lambda behavior have not been independently verified.

## Incident 3: Slow Leads List

### Investigation
I inspected the GET /api/leads endpoint and found that
separate database queries were executed for each lead
to retrieve its owner name and notes count.

### Root Cause
The endpoint suffered from the N+1 query problem.
The number of database queries increased with the
number of leads.

### Fix
Replaced the per-lead queries with a single SQL query
using LEFT JOIN, COUNT and GROUP BY.

Preserved existing access filtering and descending
creation date ordering.

### Testing
Added test/performance.test.js with 100 assigned leads
to measure database query preparations.

### Result
Before fix: 202 query preparations - FAILED.
After fix: 2 query preparations - PASSED.
Reduction: 99.01 percent.
All eight automated tests passed.

### Limitation
The test measures query preparations, not production
response time. Detailed owner name, notes count and
non-admin response correctness require further testing.
