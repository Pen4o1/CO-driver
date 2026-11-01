import { APP_USER_AGENT } from '@/core/config';
import { appError, type AppError } from '@/core/errors';
import { err, ok, type Result } from '@/core/result';

import { errorFromUnknown, type HttpGet } from '../routing/httpErrors';
import { guideAnswerSchema, type GuideAnswer } from './guideSchema';

/** Override with EXPO_PUBLIC_GUIDE_URL while the guide host is still moving. */
export const GUIDE_QUERY_URL =
  process.env.EXPO_PUBLIC_GUIDE_URL ??
  'https://rag-co-driver.onrender.com/query';

export const GUIDE_TOP_K = 3;

const CANCELLED = 'Cancelled.';

export function isGuideCancelled(error: AppError): boolean {
  return error.message === CANCELLED;
}

function isAbortError(caught: unknown): boolean {
  if (typeof caught !== 'object' || caught === null) return false;
  const name = 'name' in caught ? String(caught.name) : '';
  const message = 'message' in caught ? String(caught.message) : '';
  return name === 'AbortError' || /aborted/i.test(message);
}

function guideHttpError(status: number): AppError {
  if (status === 429) {
    return appError(
      'rate-limited',
      'The guide is busy. Try again in a moment.',
    );
  }
  if (status >= 500) {
    return appError('unknown', 'The guide is unavailable right now.');
  }
  return appError('invalid-response', `The guide returned status ${status}.`);
}

export async function queryGuide(
  query: string,
  deps: { fetchImpl: HttpGet; url?: string; topK?: number },
  options: { signal?: AbortSignal } = {},
): Promise<Result<GuideAnswer, AppError>> {
  const trimmed = query.trim();
  if (!trimmed) {
    return err(appError('invalid-response', 'Type a question first.'));
  }
  try {
    const response = await deps.fetchImpl(deps.url ?? GUIDE_QUERY_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'User-Agent': APP_USER_AGENT,
      },
      body: JSON.stringify({
        query: trimmed,
        top_k: deps.topK ?? GUIDE_TOP_K,
      }),
      signal: options.signal,
    });
    if (!response.ok) {
      return err(guideHttpError(response.status));
    }
    let json: unknown;
    try {
      json = await response.json();
    } catch (caught) {
      if (isAbortError(caught) || options.signal?.aborted) {
        return err(appError('unknown', CANCELLED));
      }
      return err(
        appError(
          'invalid-response',
          'The guide returned an unreadable answer.',
        ),
      );
    }
    const parsed = guideAnswerSchema.safeParse(json);
    if (!parsed.success) {
      return err(
        appError(
          'invalid-response',
          'The guide returned an unexpected answer.',
        ),
      );
    }
    return ok(parsed.data);
  } catch (caught) {
    if (isAbortError(caught) || options.signal?.aborted) {
      return err(appError('unknown', CANCELLED));
    }
    return err(errorFromUnknown(caught));
  }
}
