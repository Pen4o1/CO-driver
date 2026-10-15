import {
  frameSearchHits,
  SEARCH_PLACE_ZOOM,
  searchCameraPadding,
} from './searchFrame';

describe('frameSearchHits', () => {
  it('frames one coordinate as a place', () => {
    expect(frameSearchHits([{ lat: 42.7, lng: 23.3 }])).toEqual({
      kind: 'point',
      point: { lat: 42.7, lng: 23.3 },
      zoom: SEARCH_PLACE_ZOOM,
    });
  });

  it('frames a tight cluster as a place', () => {
    expect(
      frameSearchHits([
        { lat: 42.7, lng: 23.3 },
        { lat: 42.7001, lng: 23.3001 },
      ])?.kind,
    ).toBe('point');
  });

  it('frames spread matches as bounds', () => {
    expect(
      frameSearchHits([
        { lat: 42.6, lng: 23.2 },
        { lat: 42.8, lng: 23.5 },
      ]),
    ).toEqual({
      kind: 'bounds',
      bbox: [23.2, 42.6, 23.5, 42.8],
    });
  });

  it('returns null when there is nothing to show', () => {
    expect(frameSearchHits([])).toBeNull();
  });
});

describe('searchCameraPadding', () => {
  it('keeps a band of map above a tall sheet', () => {
    const pad = searchCameraPadding(610, 800);
    expect(pad.top).toBe(96);
    expect(800 - pad.top - pad.bottom).toBeGreaterThanOrEqual(120);
  });

  it('uses the sheet inset when the map has room', () => {
    expect(searchCameraPadding(180, 800).bottom).toBe(196);
  });
});
