import { skipQuoted, splitStatements } from './sqlStatements';

export type UnguardedWriteKind = 'UPDATE' | 'DELETE' | 'TRUNCATE';

export interface UnguardedWrite {
  kind: UnguardedWriteKind;
  statement: string;
}

type Node = string | Node[];

const DOLLAR_TAG = /^\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$/;
const WORD_START = /[A-Za-z_]/;
const WORD_CHAR = /[A-Za-z0-9_$]/;
const MAIN_COMMANDS = new Set(['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'MERGE', 'VALUES', 'TABLE']);
const EXPLAIN_OPTIONS = new Set(['ANALYZE', 'ANALYSE', 'VERBOSE']);

function skipBlockComment(sql: string, start: number): number {
  let depth = 0;
  let i = start;
  while (i < sql.length) {
    if (sql.startsWith('/*', i)) {
      depth += 1;
      i += 2;
    } else if (sql.startsWith('*/', i)) {
      depth -= 1;
      i += 2;
      if (depth === 0) return i;
    } else {
      i += 1;
    }
  }
  return sql.length;
}

// Groups the keywords of a statement by parentheses, dropping strings, quoted identifiers, comments and
// dollar-quoted bodies, so that a WHERE inside a subquery is never taken for the WHERE of the command.
function parse(sql: string): Node[] {
  const root: Node[] = [];
  const stack: Node[][] = [root];
  let i = 0;
  while (i < sql.length) {
    const char = sql.charAt(i);
    const current = stack[stack.length - 1] ?? root;
    if (char === '-' && sql[i + 1] === '-') {
      const end = sql.indexOf('\n', i);
      i = end === -1 ? sql.length : end;
    } else if (char === '/' && sql[i + 1] === '*') {
      i = skipBlockComment(sql, i);
    } else if (char === "'" || char === '"') {
      const escapeString = char === "'" && /[eE]/.test(sql[i - 1] ?? '') && !WORD_CHAR.test(sql[i - 2] ?? '');
      i = skipQuoted(sql, i, char, escapeString);
    } else if (char === '$' && !WORD_CHAR.test(sql[i - 1] ?? '')) {
      const tag = DOLLAR_TAG.exec(sql.slice(i))?.[0];
      if (!tag) {
        i += 1;
        continue;
      }
      const close = sql.indexOf(tag, i + tag.length);
      i = close === -1 ? sql.length : close + tag.length;
    } else if (char === '(') {
      const group: Node[] = [];
      current.push(group);
      stack.push(group);
      i += 1;
    } else if (char === ')') {
      if (stack.length > 1) stack.pop();
      i += 1;
    } else if (WORD_START.test(char) && !WORD_CHAR.test(sql[i - 1] ?? '')) {
      let end = i + 1;
      while (end < sql.length && WORD_CHAR.test(sql.charAt(end))) end += 1;
      current.push(sql.slice(i, end).toUpperCase());
      i = end;
    } else {
      i += 1;
    }
  }
  return root;
}

function words(nodes: Node[]): string[] {
  return nodes.filter((node): node is string => typeof node === 'string');
}

function commandOf(nodes: Node[]): { command: string; rest: string[] } | null {
  const level = words(nodes);
  let index = 0;
  if (level[index] === 'EXPLAIN') {
    index += 1;
    while (EXPLAIN_OPTIONS.has(level[index] ?? '')) index += 1;
  }
  if (level[index] === 'WITH') {
    const main = level.findIndex((word, position) => position > index && MAIN_COMMANDS.has(word));
    if (main === -1) return null;
    index = main;
  }
  const command = level[index];
  return command ? { command, rest: level.slice(index + 1) } : null;
}

function unguardedKinds(nodes: Node[], isStatement: boolean): UnguardedWriteKind[] {
  const kinds: UnguardedWriteKind[] = [];
  const found = commandOf(nodes);
  if (found) {
    if (isStatement && found.command === 'TRUNCATE') kinds.push('TRUNCATE');
    if ((found.command === 'UPDATE' || found.command === 'DELETE') && !found.rest.includes('WHERE')) {
      kinds.push(found.command);
    }
  }
  for (const node of nodes) {
    if (Array.isArray(node)) kinds.push(...unguardedKinds(node, false));
  }
  return kinds;
}

export function findUnguardedWrites(sql: string): UnguardedWrite[] {
  return splitStatements(sql).flatMap((range) => {
    const statement = sql.slice(range.from, range.to);
    return unguardedKinds(parse(statement), true).map((kind) => ({ kind, statement }));
  });
}
