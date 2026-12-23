import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';

test('dashboard counts existing leads for today from database', async () => {
  const t = await startTestServer({
    clock: () => new Date('2026-12-23T10:00:00Z')
  });

  try {
    const insert = t.db.prepare(
      `INSERT INTO leads (name, email, message, created_at)
       VALUES (?, ?, ?, ?)`
    );

    insert.run(
      'Today Lead 1', 'a@test.com', 'Hi',
      '2026-12-23T04:00:00.000Z'
    );

    insert.run(
      'Today Lead 2', 'b@test.com', 'Hi',
      '2026-12-23T05:00:00.000Z'
    );

    insert.run(
      'Yesterday Lead', 'c@test.com', 'Hi',
      '2026-12-22T17:00:00.000Z'
    );

    const res = await t.request('/api/stats');

    assert.equal(res.status, 200);
    assert.equal(res.body.leadsToday, 2);
  } finally {
    await t.close();
  }
});