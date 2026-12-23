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

## Incident 4: Incorrect Team Access

### Investigation
I inspected server/lib/access.js and the lead details
and notes endpoints in server/app.js.

### Root Cause
Managers and administrators shared the same unrestricted
access condition. Individual lead details and notes
endpoints also lacked lead-level authorization checks.

### Fix
Separated administrator and manager access rules.
Managers are now restricted to their own team.
Applied leadScope authorization to individual lead
details and notes creation endpoints.
Unauthorized lead requests return HTTP 404.

### Testing
Added two regression tests in test/access.test.js
covering manager list filtering and unauthorized
lead details and notes access.

### Result
Before fix: Manager received 2 leads instead of 1.
Before endpoint fix: Unauthorized details returned 200
instead of 404.

After fix: Both regression tests passed.
Unauthorized notes are rejected and not saved.
All ten automated tests passed.

### Limitation
Additional administrator and member permission
combinations require further testing.

## Incident 5: Missing Notes After Database Migration

### Investigation
Inspected the existing database migrations, notes
API and database seed script.

### Root Cause
Migration 003 used WHERE content IS NOT NULL
instead of WHERE content IS NULL.
Existing notes were therefore not copied from
the body column into the new content column.

The seed script also populated only the body column.

### Fix
Created migration 004_restore_notes_content.sql
to restore missing note content without overwriting
existing non-null content.

Updated the seed script to populate both body
and content columns.

Existing migration files were left unchanged.

### Testing
Added a regression test in test/migration.test.js.

Before migration fix:
Expected Customer interested but received NULL.

After migration fix:
Missing legacy content was restored and existing
updated content was preserved.
All eleven automated tests passed.

### Limitation
The migration was verified using an in-memory
database. Production migration and fresh seed
execution have not yet been independently verified.

## Incident 6: Duplicate Leads and Thank-You Emails

### Investigation
Inspected the public enquiry endpoint, frontend
submission ID handling, database schema and mailer.

### Root Cause
The backend did not enforce submission ID uniqueness.
Concurrent requests could create duplicate leads
and trigger multiple thank-you emails.
Emails were sent before database insertion.

### Fix
Created migration 005_unique_submission_id.sql
to enforce unique submission IDs at database level.

Updated the enquiry endpoint to insert the lead
before sending the thank-you email.

Repeated submissions return the existing lead ID
without sending another email.

### Testing
Added a concurrent submission regression test
in test/idempotency.test.js using Promise.all.

Before fix:
Two leads were created instead of one.

After fix:
The regression test verifies one lead, one email
and the same lead ID for repeated submissions.

### Limitation
Email provider failure and automatic retry handling
are not implemented.
Requests without submission IDs are not deduplicated.
Existing production duplicate IDs require checking
before applying the unique index.

## Final Verification: Seed Script Correction

Fresh database testing exposed a ReferenceError
because the notes loop was outside the lead loop.

Corrected the loop placement while preserving
the original sample data generation logic.

Verification results:
- Fresh seed execution successful.
- Missing note content: 0.
- Automated tests: 12 passed, 0 failed.
