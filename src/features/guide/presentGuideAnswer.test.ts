import {
  columnWidths,
  fitColumnWidths,
  GUIDE_COL_WIDE,
} from './guideTableLayout';
import { guideTables, presentGuideAnswer } from './presentGuideAnswer';

const GRADES = {
  title: '1. What a grade means',
  headers: ['Grade', 'Name on screen', 'Radius of the bend', 'Extra rule'],
  rows: [
    [
      '1',
      'Hairpin',
      '20 m or tighter',
      'The road must also turn at least 120°.',
    ],
    ['3', 'Tight', 'Over 40 m, up to 80 m', ''],
  ],
};

describe('presentGuideAnswer', () => {
  it('keeps prose and appends a table the answer did not paste', () => {
    const blocks = presentGuideAnswer('A 1 is a hairpin.', [GRADES]);
    expect(blocks.map((block) => block.kind)).toEqual(['text', 'table']);
    expect(blocks[0]).toEqual({ kind: 'text', text: 'A 1 is a hairpin.' });
    expect(blocks[1]).toMatchObject({ table: GRADES });
  });

  it('replaces a pasted markdown table with the titled copy', () => {
    const answer = [
      'Grades run from tight to open.',
      '',
      '| Grade | Name on screen | Radius of the bend | Extra rule |',
      '| --- | --- | --- | --- |',
      '| 1 | Hairpin | 20 m or tighter | The road must also turn at least 120°. |',
      '',
      'A 6 is flat.',
    ].join('\n');
    const blocks = presentGuideAnswer(answer, [GRADES]);
    expect(blocks.map((block) => block.kind)).toEqual([
      'text',
      'table',
      'text',
    ]);
    expect(blocks[1]).toMatchObject({
      kind: 'table',
      table: { title: '1. What a grade means' },
    });
    const table = blocks[1]?.kind === 'table' ? blocks[1].table : null;
    expect(table?.rows).toHaveLength(2);
  });

  it('draws a markdown table when the host sent none', () => {
    const answer = [
      '| Gap | Word |',
      '| --- | --- |',
      '| Under 25 m | into |',
    ].join('\n');
    const blocks = presentGuideAnswer(answer, []);
    expect(blocks).toEqual([
      {
        kind: 'table',
        table: {
          title: '',
          headers: ['Gap', 'Word'],
          rows: [['Under 25 m', 'into']],
        },
      },
    ]);
  });

  it('does not treat a fenced pipe line as a table', () => {
    const answer = [
      '```',
      '| not | a | table |',
      '| --- | --- | --- |',
      '```',
    ].join('\n');
    expect(
      presentGuideAnswer(answer, []).every((block) => block.kind === 'text'),
    ).toBe(true);
  });
});

describe('guideTables', () => {
  it('uses the top-level list when the host sent one', () => {
    const tables = guideTables({
      tables: [GRADES],
      matches: [
        {
          tables: [
            {
              title: 'other',
              headers: ['A'],
              rows: [['b']],
            },
          ],
        },
      ],
    });
    expect(tables).toEqual([GRADES]);
  });

  it('falls back to match tables and drops duplicates', () => {
    const tables = guideTables({
      tables: [],
      matches: [{ tables: [GRADES] }, { tables: [GRADES] }],
    });
    expect(tables).toEqual([GRADES]);
  });
});

describe('columnWidths', () => {
  it('gives prose columns room to wrap', () => {
    const widths = columnWidths(GRADES.headers, GRADES.rows);
    expect(widths[0]).toBeLessThan(widths[3] ?? 0);
    expect(widths[3]).toBe(GUIDE_COL_WIDE);
  });

  it('fills leftover width on the last column', () => {
    expect(fitColumnWidths([88, 148], 400)).toEqual([88, 312]);
    expect(fitColumnWidths([88, 148], 100)).toEqual([88, 148]);
  });
});
