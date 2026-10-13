import { appError, isAppError, type AppError } from '@/core/errors';
import { fromPromise, type Result } from '@/core/result';
import type { LatLng, RouteCandidate, RouteStyle } from '@/core/types';
import { generateCandidates } from '@/features/routing/generateCandidates';
import { getProviderRegistry, getRoadSnapper } from '@/features/routing';
import { deleteVoicePrepare, updateRoute } from '@/features/storage';
import { useSettings } from '@/state/settings';

/** Replace the saved finish with where the drive stopped, then reroute. */
export async function saveStoppedFinish(input: {
  routeId: string;
  start: LatLng;
  end: LatLng;
  profileId: RouteStyle;
}): Promise<Result<RouteCandidate, AppError>> {
  return fromPromise(async () => {
    const registry = getProviderRegistry();
    const candidates = await generateCandidates(
      {
        start: input.start,
        end: input.end,
        mode: 'ab',
        profileId: input.profileId,
        preferId: useSettings.getState().providerId,
      },
      {
        ors: registry.get('ors'),
        valhalla: registry.get('valhalla'),
        mock: registry.get('mock'),
        snap: getRoadSnapper(),
      },
    );
    const next = candidates[0];
    if (!next) {
      throw appError('no-route', 'No route to where you stopped.');
    }
    await updateRoute(input.routeId, { candidate: next });
    try {
      await deleteVoicePrepare(input.routeId);
    } catch (caught) {
      console.warn('[finish] could not clear prepared calls', caught);
    }
    return next;
  }, toAppError);
}

function toAppError(caught: unknown): AppError {
  if (isAppError(caught)) return caught;
  return appError(
    'unknown',
    caught instanceof Error ? caught.message : 'Could not update the finish.',
    { cause: caught },
  );
}
