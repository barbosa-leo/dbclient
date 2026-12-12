import type { SqlDiagnostic, SqlDiagnosticSeverity } from '@/services/query';
import { splitStatements } from './sqlStatements';
import type { StatementRange } from './sqlStatements';

export interface RunRequest {
  sql: string;
  offset: number;
}

export interface EditorDiagnostic {
  from: number;
  to: number;
  line: number;
  column: number;
  severity: SqlDiagnosticSeverity;
  message: string;
}

export function statementsOf(sql: string): { ranges: StatementRange[]; texts: string[] } {
  const ranges = splitStatements(sql);
  return { ranges, texts: ranges.map((range) => sql.slice(range.from, range.to)) };
}

function lineAndColumn(doc: string, offset: number): { line: number; column: number } {
  const before = doc.slice(0, offset);
  const lineStart = before.lastIndexOf('\n') + 1;
  return { line: before.split('\n').length, column: offset - lineStart + 1 };
}

// Postgres counts characters (code points); JavaScript strings index UTF-16 units, so a character outside the
// BMP, such as an emoji, takes two.
function codePointToUnitOffset(text: string, characters: number): number {
  let units = 0;
  let count = 0;
  for (const char of text) {
    if (count === characters) break;
    units += char.length;
    count += 1;
  }
  return units;
}

// Postgres reports a 1-based character position inside the statement it parsed (0 when it has none, and
// length + 1 for "at end of input"); the editor needs a non-empty range in the whole document.
export function toEditorDiagnostics(
  doc: string,
  request: RunRequest,
  ranges: StatementRange[],
  diagnostics: SqlDiagnostic[],
): EditorDiagnostic[] {
  return diagnostics.flatMap((diagnostic) => {
    const range = ranges[diagnostic.statement];
    if (!range) return [];
    const start = request.offset + range.from;
    const end = Math.max(start + 1, request.offset + range.to);
    const statement = doc.slice(start, request.offset + range.to);
    let from = diagnostic.position > 0 ? start + codePointToUnitOffset(statement, diagnostic.position - 1) : start;
    from = Math.min(Math.max(from, start), end - 1);
    let to = diagnostic.position > 0 ? from + 1 : end;
    while (diagnostic.position > 0 && to < end && /[A-Za-z0-9_$]/.test(doc.charAt(to)) && /[A-Za-z0-9_$]/.test(doc.charAt(from))) {
      to += 1;
    }
    return [{ from, to: Math.min(to, doc.length), ...lineAndColumn(doc, from), severity: diagnostic.severity, message: diagnostic.message }];
  });
}
