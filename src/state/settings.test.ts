import { useSession } from '@/state/session';
import { useSettings } from '@/state/settings';

describe('settings lock', () => {
  afterEach(() => {
    useSession.setState({ status: 'idle' });
  });

  it('keeps voice, units, and call options unchanged while driving', () => {
    const before = useSettings.getState();
    const nextUnits = before.unitSystem === 'metric' ? 'imperial' : 'metric';
    const nextLead = before.leadPreset === 'early' ? 'late' : 'early';
    const nextVolume = before.voiceVolume === 0.2 ? 0.8 : 0.2;

    useSession.setState({ status: 'driving' });
    useSettings.getState().patch({
      unitSystem: nextUnits,
      voiceVolume: nextVolume,
    });
    expect(useSettings.getState().unitSystem).toBe(before.unitSystem);
    expect(useSettings.getState().voiceVolume).toBe(before.voiceVolume);

    useSession.setState({ status: 'off-route' });
    useSettings.getState().patch({ leadPreset: nextLead });
    expect(useSettings.getState().leadPreset).toBe(before.leadPreset);

    useSession.setState({ status: 'idle' });
    useSettings.getState().patch({ unitSystem: nextUnits });
    expect(useSettings.getState().unitSystem).toBe(nextUnits);
    useSettings.getState().patch({ unitSystem: before.unitSystem });
  });
});
