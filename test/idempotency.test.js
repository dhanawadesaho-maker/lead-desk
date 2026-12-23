import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';

test('duplicate submissions create only one lead and one email', async () => {
  const t = await startTestServer();

  try {
    const body = {
      name: 'Test Customer',
      email: 'customer@test.com',
      message: 'Interested in your services',
      team: 'sales',
      submission_id: 'submission-123'
    };

    const [first, second] = await Promise.all([
      t.request('/api/leads', {
        method: 'POST',
        body
      }),
      t.request('/api/leads', {
        method: 'POST',
        body
      })
    ]);

    const leads = t.db.prepare(
      'SELECT COUNT(*) AS count FROM leads'
    ).get();

    const emails = t.db.prepare(
      'SELECT COUNT(*) AS count FROM outbox'
    ).get();

    assert.equal(leads.count, 1);
    assert.equal(emails.count, 1);

    assert.ok([200, 201].includes(first.status));
    assert.ok([200, 201].includes(second.status));

    assert.equal(first.body.id, second.body.id);

  } finally {
    await t.close();
  }
});