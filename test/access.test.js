import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, addUser } from './helpers.js';

// Test 1: Manager can only see their own team leads.
test('sales manager can only see sales team leads', async () => {
  const t = await startTestServer();

  try {
    addUser(t.db, {
      id: 1,
      role: 'manager',
      team: 'sales'
    });

    const insert = t.db.prepare(`
      INSERT INTO leads (name, email, message, team)
      VALUES (?, ?, ?, ?)
    `);

    insert.run(
      'Sales Lead', 'sales@test.com', 'Hello', 'sales'
    );

    insert.run(
      'Accounts Lead', 'accounts@test.com', 'Hello', 'accounts'
    );

    const res = await t.request('/api/leads', {
      userId: 1
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.length, 1);
    assert.equal(res.body[0].team, 'sales');

  } finally {
    await t.close();
  }
});

// Test 2: Manager cannot access another team's lead or add notes.
test('sales manager cannot access another team lead details or add notes', async () => {
  const t = await startTestServer();

  try {
    addUser(t.db, {
      id: 1,
      role: 'manager',
      team: 'sales'
    });

    const result = t.db.prepare(`
      INSERT INTO leads (name, email, message, team)
      VALUES (?, ?, ?, ?)
    `).run(
      'Accounts Lead',
      'accounts@test.com',
      'Hello',
      'accounts'
    );

    const leadId = Number(result.lastInsertRowid);

    const details = await t.request(`/api/leads/${leadId}`, {
      userId: 1
    });

    const note = await t.request(`/api/leads/${leadId}/notes`, {
      method: 'POST',
      userId: 1,
      body: { text: 'Unauthorized note' }
    });

    assert.equal(details.status, 404);
    assert.equal(note.status, 404);

    const { count } = t.db.prepare(
      'SELECT COUNT(*) AS count FROM notes WHERE lead_id = ?'
    ).get(leadId);

    assert.equal(count, 0);

  } finally {
    await t.close();
  }
});