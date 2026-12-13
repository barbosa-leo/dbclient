import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { SqlDiagnostic } from '@/services/query';
import { statementsOf, toEditorDiagnostics } from './sqlValidation';

function diagnose(doc: string, statement: number, position: number) {
  const { ranges } = statementsOf(doc);
  const diagnostic: SqlDiagnostic = { statement, position, message: 'syntax error', code: '42601', severity: 'error' };
  return toEditorDiagnostics(doc, { sql: doc, offset: 0 }, ranges, [diagnostic])[0];
}

test('counts the Postgres position in characters, so an emoji before the error does not shift it', () => {
  const doc = "SELECT '😀' ,, 1;";
  const found = diagnose(doc, 0, 13);
  assert.equal(found?.from, doc.lastIndexOf(','));
  assert.equal(found?.column, 14);
});

test('keeps accents, ASCII and later statements in place', () => {
  const doc = "SELECT 'ação' ,, 1;\nSELEC 2;";
  assert.equal(diagnose(doc, 0, 16)?.from, doc.lastIndexOf(',,') + 1);
  const second = diagnose(doc, 1, 1);
  assert.equal(doc.slice(second?.from, second?.to), 'SELEC');
  assert.equal(second?.line, 2);
});
