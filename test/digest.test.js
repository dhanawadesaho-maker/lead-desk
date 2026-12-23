import { test } from 'node:test';
import assert from 'node:assert/strict';
import { digestWindow } from '../server/lib/digest.js';
import { startTestServer } from './helpers.js';

// Test 1: Timezone boundaries
test('digest uses correct IST day boundaries in UTC runtime', () => {
  const previousTZ = process.env.TZ;
  process.env.TZ = 'UTC';

  try {
    const now = new Date('2026-12-23T03:30:00Z');
    const { ymd, start, end } = digestWindow(now);

    assert.equal(ymd, '2026-12-22');

    assert.equal(
      start.toISOString(),
      '2026-12-21T18:30:00.000Z'
    );

    assert.equal(
      end.toISOString(),
      '2026-12-22T18:29:59.999Z'
    );
  } finally {
    if (previousTZ === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = previousTZ;
    }
  }
});

// Test 2: Daily summary
test('daily summary includes yesterday IST leads only', async () => {
  const t = await startTestServer({
    clock: () => new Date('2026-12-23T03:30:00Z')
  });

  try {
    const insert = t.db.prepare(
      `INSERT INTO leads (name, email, message, created_at)
       VALUES (?, ?, ?, ?)`
    );

    insert.run(
      'Early Lead', 'early@test.com', 'Hi',
      '2026-12-21T19:00:00.000Z'
    );

    insert.run(
      'Late Lead', 'late@test.com', 'Hi',
      '2026-12-22T18:00:00.000Z'
    );

    insert.run(
      'Today Lead', 'today@test.com', 'Hi',
      '2026-12-22T19:00:00.000Z'
    );

    const res = await t.request('/api/internal/digest', {
      method: 'POST'
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.count, 2);

    assert.deepEqual(
      res.body.leads.map(lead => lead.name),
      ['Early Lead', 'Late Lead']
    );
  } finally {
    await t.close();
  }
});