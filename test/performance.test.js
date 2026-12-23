import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, addUser } from './helpers.js';

test('leads list avoids N+1 database queries', async () => {
  const t = await startTestServer();

  try {
    addUser(t.db, {
      id: 1,
      role: 'admin',
      team: 'sales'
    });

    const insert = t.db.prepare(
      `INSERT INTO leads (name, email, message, owner_id)
       VALUES (?, ?, ?, ?)`
    );

    for (let i = 1; i <= 100; i++) {
      insert.run(
        `Lead ${i}`,
        `lead${i}@test.com`,
        'Test message',
        1
      );
    }

    let queryCount = 0;

    const originalPrepare = t.db.prepare.bind(t.db);

    t.db.prepare = (...args) => {
      queryCount++;
      return originalPrepare(...args);
    };

    const res = await t.request('/api/leads', {
      userId: 1
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.length, 100);

    console.log('Database queries prepared:', queryCount);

    assert.ok(
      queryCount <= 3,
      `Expected at most 3 queries, received ${queryCount}`
    );

  } finally {
    await t.close();
  }
});