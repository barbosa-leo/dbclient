import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findUnguardedWrites } from './sqlWriteGuards';

function kinds(sql: string): string[] {
  return findUnguardedWrites(sql).map((write) => write.kind);
}

test('flags UPDATE and DELETE without WHERE', () => {
  assert.deepEqual(kinds('UPDATE users SET active = false'), ['UPDATE']);
  assert.deepEqual(kinds('delete from users;'), ['DELETE']);
});

test('accepts UPDATE and DELETE with WHERE, including WHERE CURRENT OF', () => {
  assert.deepEqual(kinds('UPDATE users SET active = false WHERE id = 1'), []);
  assert.deepEqual(kinds('DELETE FROM users USING teams WHERE users.team_id = teams.id'), []);
  assert.deepEqual(kinds('DELETE FROM users WHERE CURRENT OF users_cursor'), []);
});

test('does not count a WHERE inside a subquery', () => {
  assert.deepEqual(kinds('UPDATE users SET score = (SELECT max(score) FROM games WHERE games.user_id = 1)'), ['UPDATE']);
  assert.deepEqual(kinds('DELETE FROM users USING (SELECT id FROM banned WHERE until > now()) b'), ['DELETE']);
});

test('ignores WHERE inside strings, identifiers, comments and dollar quotes', () => {
  assert.deepEqual(kinds("UPDATE notes SET body = 'where clause'"), ['UPDATE']);
  assert.deepEqual(kinds('UPDATE "where" SET x = 1 -- WHERE id = 1'), ['UPDATE']);
  assert.deepEqual(kinds('DELETE FROM logs /* WHERE old */'), ['DELETE']);
  assert.deepEqual(kinds('UPDATE t SET body = $$ WHERE $$'), ['UPDATE']);
});

test('finds the main command after a CTE, and data-modifying CTEs', () => {
  assert.deepEqual(kinds('WITH old AS (SELECT id FROM t WHERE x) DELETE FROM t'), ['DELETE']);
  assert.deepEqual(kinds('WITH old AS (SELECT id FROM t) DELETE FROM t WHERE id IN (SELECT id FROM old)'), []);
  assert.deepEqual(kinds('WITH gone AS (DELETE FROM t RETURNING *) SELECT count(*) FROM gone'), ['DELETE']);
});

test('always flags TRUNCATE', () => {
  assert.deepEqual(kinds('TRUNCATE logs'), ['TRUNCATE']);
  assert.deepEqual(kinds('truncate table a, b restart identity'), ['TRUNCATE']);
});

test('checks every statement of a script', () => {
  const writes = findUnguardedWrites('SELECT 1; UPDATE a SET x = 1 WHERE id = 2; DELETE FROM b; TRUNCATE c;');
  assert.deepEqual(writes.map((write) => write.kind), ['DELETE', 'TRUNCATE']);
  assert.equal(writes[0]?.statement, 'DELETE FROM b;');
});

test('leaves reads, inserts and upserts alone', () => {
  assert.deepEqual(kinds('SELECT * FROM users'), []);
  assert.deepEqual(kinds('INSERT INTO t (id) VALUES (1) ON CONFLICT (id) DO UPDATE SET x = 1'), []);
  assert.deepEqual(kinds("CREATE FUNCTION f() RETURNS void AS $$ DELETE FROM t $$ LANGUAGE sql"), []);
});

test('flags EXPLAIN ANALYZE of a write without WHERE', () => {
  assert.deepEqual(kinds('EXPLAIN ANALYZE DELETE FROM t'), ['DELETE']);
});

test('reads a backslash-escaped quote inside an E string', () => {
  assert.deepEqual(kinds("UPDATE clientes SET nome = E'\\'s WHERE id = 1';"), ['UPDATE']);
  assert.deepEqual(kinds("UPDATE clientes SET nome = E'\\'s' WHERE id = 1;"), []);
  assert.deepEqual(kinds("UPDATE clientes SET nome = 'a\\' WHERE id = 1"), []);
});
