import {
  GUIDE_QUERY_URL,
  GUIDE_TOP_K,
  isGuideCancelled,
  queryGuide,
} from './queryGuide';

const ANSWER = {
  answer: 'Grade 4 is a medium corner.',
  sources: ['grades.md'],
  matches: [
    {
      text: 'Grade 4 means medium.',
      source: 'grades.md',
      score: 0.81,
      chunk_index: 2,
    },
  ],
};

function jsonResponse(body: unknown, status = 200) {
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: { get: () => null },
    json: async () => body,
    text: async () => JSON.stringify(body),
  };
}

describe('queryGuide', () => {
  it('posts the question and parses the answer', async () => {
    let requested = '';
    let body = '';
    const fetchImpl = jest.fn(async (url: string, init: { body?: string }) => {
      requested = url;
      body = init.body ?? '';
      return jsonResponse(ANSWER);
    });
    const result = await queryGuide('  What is a grade 4? ', { fetchImpl });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.answer).toBe('Grade 4 is a medium corner.');
    expect(result.value.sources).toEqual(['grades.md']);
    expect(result.value.tables).toEqual([]);
    expect(result.value.matches[0]?.chunk_index).toBe(2);
    expect(result.value.matches[0]?.tables).toEqual([]);
    expect(result.value.matches[0]?.kind).toBeUndefined();
    expect(requested).toBe(GUIDE_QUERY_URL);
    expect(JSON.parse(body)).toEqual({
      query: 'What is a grade 4?',
      top_k: GUIDE_TOP_K,
    });
  });

  it('keeps tables and the match kind from the new response', async () => {
    const fetchImpl = jest.fn(async () =>
      jsonResponse({
        answer: 'A 1 is a hairpin.',
        sources: ['CLIENT-GUIDE.md'],
        tables: [
          {
            title: '1. What a grade means',
            headers: ['Grade', 'Name on screen'],
            rows: [['1', 'Hairpin']],
          },
        ],
        matches: [
          {
            text: '| Grade | Name on screen |',
            source: 'CLIENT-GUIDE.md',
            score: 0.9,
            chunk_index: 4,
            kind: 'table',
            tables: [
              {
                title: '1. What a grade means',
                headers: ['Grade', 'Name on screen'],
                rows: [['1', 'Hairpin']],
              },
            ],
          },
        ],
      }),
    );
    const result = await queryGuide('What do grades mean?', { fetchImpl });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.tables[0]?.title).toBe('1. What a grade means');
    expect(result.value.tables[0]?.rows).toEqual([['1', 'Hairpin']]);
    expect(result.value.matches[0]?.kind).toBe('table');
  });

  it('does not call the network for a blank question', async () => {
    const fetchImpl = jest.fn(async () => jsonResponse(ANSWER));
    const result = await queryGuide('   ', { fetchImpl });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.message).toBe('Type a question first.');
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('reports a busy guide without throwing', async () => {
    const fetchImpl = jest.fn(async () =>
      jsonResponse({ detail: 'slow' }, 429),
    );
    const result = await queryGuide('grades', { fetchImpl });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.code).toBe('rate-limited');
  });

  it('rejects a body that is not an answer', async () => {
    const fetchImpl = jest.fn(async () => jsonResponse({ answer: 4 }));
    const result = await queryGuide('grades', { fetchImpl });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.code).toBe('invalid-response');
  });

  it('treats a dropped connection as offline', async () => {
    const fetchImpl = jest.fn(async () => {
      throw new TypeError('Network request failed');
    });
    const result = await queryGuide('grades', { fetchImpl });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.code).toBe('offline');
  });

  it('treats a cancelled request as cancelled', async () => {
    const aborted = new Error('Aborted');
    aborted.name = 'AbortError';
    const fetchImpl = jest.fn(async () => {
      throw aborted;
    });
    const result = await queryGuide('grades', { fetchImpl });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(isGuideCancelled(result.error)).toBe(true);
  });
});
