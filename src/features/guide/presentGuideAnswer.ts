import type { GuideTable } from './guideSchema';

export type GuideBlock =
  { kind: 'text'; text: string } | { kind: 'table'; table: GuideTable };

const ROW = /^\s*\|.*\|\s*$/;

function cleanCell(raw: string): string {
  return raw
    .replace(/\\\|/g, '|')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitCells(line: string): string[] {
  const body = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return body.split('|').map(cleanCell);
}

function isSeparator(line: string): boolean {
  if (!ROW.test(line)) return false;
  const cells = splitCells(line);
  return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
}

function isRow(line: string): boolean {
  return ROW.test(line) && !isSeparator(line);
}

function norm(value: string): string {
  return value.trim().toLowerCase();
}

function sameHeaders(a: GuideTable, b: GuideTable): boolean {
  if (a.headers.length !== b.headers.length) return false;
  return a.headers.every(
    (header, index) => norm(header) === norm(b.headers[index] ?? ''),
  );
}

function sameRow(a: readonly string[], b: readonly string[]): boolean {
  const width = Math.max(a.length, b.length);
  for (let index = 0; index < width; index += 1) {
    if (norm(a[index] ?? '') !== norm(b[index] ?? '')) return false;
  }
  return true;
}

/** True when every row of `partial` also appears in `full`. */
function covers(full: GuideTable, partial: GuideTable): boolean {
  if (!sameHeaders(full, partial) || partial.rows.length === 0) return false;
  return partial.rows.every((row) =>
    full.rows.some((fullRow) => sameRow(fullRow, row)),
  );
}

function usable(table: GuideTable): boolean {
  return table.headers.length > 0 && table.rows.length > 0;
}

function preferTitle(chosen: GuideTable, other: GuideTable): GuideTable {
  if (chosen.title.trim()) return chosen;
  return { ...chosen, title: other.title };
}

function dedupe(tables: readonly GuideTable[]): GuideTable[] {
  const kept: GuideTable[] = [];
  for (const table of tables) {
    const index = kept.findIndex(
      (existing) =>
        sameHeaders(existing, table) &&
        (covers(existing, table) || covers(table, existing)),
    );
    if (index < 0) {
      kept.push(table);
      continue;
    }
    const existing = kept[index];
    if (existing && covers(table, existing) && !covers(existing, table)) {
      kept[index] = preferTitle(table, existing);
    }
  }
  return kept;
}

export function guideTables(answer: {
  tables: readonly GuideTable[];
  matches: readonly { tables: readonly GuideTable[] }[];
}): GuideTable[] {
  const listed = answer.tables.filter(usable);
  if (listed.length > 0) return dedupe(listed);
  return dedupe(answer.matches.flatMap((match) => match.tables).filter(usable));
}

function tidyProse(raw: string): string {
  return raw
    .split('\n')
    .map((line) => line.replace(/^#{1,6}\s+/, '').replace(/[ \t]+$/, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function readTable(
  lines: readonly string[],
  headerIndex: number,
): { table: GuideTable; next: number } | null {
  const headers = splitCells(lines[headerIndex] ?? '');
  let cursor = headerIndex + 2;
  const rows: string[][] = [];
  while (cursor < lines.length && isRow(lines[cursor] ?? '')) {
    if (isSeparator(lines[cursor + 1] ?? '')) break;
    const cells = splitCells(lines[cursor] ?? '');
    rows.push(headers.map((_, col) => cells[col] ?? ''));
    cursor += 1;
  }
  if (headers.length === 0 || rows.length === 0) return null;
  return { table: { title: '', headers, rows }, next: cursor };
}

function splitAnswer(answer: string): GuideBlock[] {
  const lines = answer.replace(/\r\n/g, '\n').split('\n');
  const blocks: GuideBlock[] = [];
  const prose: string[] = [];
  let inFence = false;

  const flush = () => {
    const text = tidyProse(prose.join('\n'));
    prose.length = 0;
    if (text) blocks.push({ kind: 'text', text });
  };

  let index = 0;
  while (index < lines.length) {
    const line = lines[index] ?? '';
    if (line.trim().startsWith('```')) {
      inFence = !inFence;
      prose.push(line);
      index += 1;
      continue;
    }
    if (!inFence && isRow(line) && isSeparator(lines[index + 1] ?? '')) {
      const read = readTable(lines, index);
      if (read) {
        flush();
        blocks.push({ kind: 'table', table: read.table });
        index = read.next;
        continue;
      }
    }
    prose.push(line);
    index += 1;
  }
  flush();
  return blocks;
}

export function presentGuideAnswer(
  answer: string,
  tables: readonly GuideTable[],
): GuideBlock[] {
  const pending = tables.filter(usable);
  const used = new Set<number>();
  const merged: GuideBlock[] = [];

  for (const block of splitAnswer(answer)) {
    if (block.kind === 'text') {
      merged.push(block);
      continue;
    }
    const match = pending.findIndex(
      (table, index) => !used.has(index) && covers(table, block.table),
    );
    if (match < 0) {
      merged.push(block);
      continue;
    }
    used.add(match);
    const chosen = pending[match];
    if (!chosen) continue;
    merged.push({ kind: 'table', table: preferTitle(chosen, block.table) });
  }

  pending.forEach((table, index) => {
    if (!used.has(index)) merged.push({ kind: 'table', table });
  });
  return merged;
}
