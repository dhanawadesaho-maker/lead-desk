import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb, migrate } from '../server/db.js';

test('migration restores missing legacy note content', () => {
  const db = openDb(':memory:');

  try {
    migrate(db);

    db.prepare(`
      INSERT INTO users (id, name, email, role, team)
      VALUES (1, 'Manager', 'manager@test.com', 'manager', 'sales')
    `).run();

    db.prepare(`
      INSERT INTO leads (id, name, email, message)
      VALUES (1, 'Test Lead', 'lead@test.com', 'Hello')
    `).run();

    db.prepare(`
      INSERT INTO notes (lead_id, author_id, body, content)
      VALUES (1, 1, 'Customer interested', NULL)
    `).run();

    db.prepare(`
      INSERT INTO notes (lead_id, author_id, body, content)
      VALUES (1, 1, 'Old text', 'Updated text')
    `).run();

    db.prepare(`
      DELETE FROM schema_migrations
      WHERE name = ?
    `).run('004_restore_notes_content.sql');

    migrate(db);

    const notes = db.prepare(`
      SELECT content FROM notes ORDER BY id
    `).all();

    assert.equal(notes[0].content, 'Customer interested');
    assert.equal(notes[1].content, 'Updated text');

  } finally {
    db.close();
  }
});