import {
  claimHudLive,
  getHudLive,
  hudStructureKey,
  publishHudLive,
  resetHudLive,
  subscribeHudLive,
} from './hudLive';

describe('hud live readout', () => {
  afterEach(() => {
    resetHudLive();
  });

  it('notifies when the distance changes and skips an identical fix', () => {
    const listener = jest.fn();
    const unsub = subscribeHudLive(listener);
    try {
      publishHudLive({
        seen: true,
        speedMps: 10,
        alongM: 20,
        metresToCall: 80,
      });
      publishHudLive({
        seen: true,
        speedMps: 10,
        alongM: 20,
        metresToCall: 80,
      });
      expect(listener).toHaveBeenCalledTimes(1);
    } finally {
      unsub();
    }
  });

  it('claims a fresh readout without notifying the screen that is leaving', () => {
    const listener = jest.fn();
    const unsub = subscribeHudLive(listener);
    try {
      publishHudLive({
        seen: true,
        speedMps: 10,
        alongM: 20,
        metresToCall: 80,
      });
      listener.mockClear();
      claimHudLive();
      expect(listener).not.toHaveBeenCalled();
      expect(getHudLive().seen).toBe(false);
    } finally {
      unsub();
    }
  });
  it('treats the same notes as one HUD frame when only distance moved', () => {
    const notes = [{ id: 'a' }, { id: 'b' }];
    expect(hudStructureKey({ status: 'on-route', nextNotes: notes })).toBe(
      hudStructureKey({ status: 'on-route', nextNotes: notes }),
    );
    expect(hudStructureKey({ status: 'on-route', nextNotes: notes })).not.toBe(
      hudStructureKey({ status: 'off-route', nextNotes: notes }),
    );
    expect(hudStructureKey({ status: 'on-route', nextNotes: notes })).not.toBe(
      hudStructureKey({ status: 'on-route', nextNotes: [{ id: 'c' }] }),
    );
  });
});
