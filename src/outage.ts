/** An error status from a service, kept on the error so isOutage can read it
 * (Octokit's errors carry one too). */
export class ServiceError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

/**
 * True when GitHub or Gemini couldn't be used at all: rate limited, erroring
 * or unreachable. That says nothing about the fix, so it doesn't count
 * towards giving up on it (pipeline.ts MAX_FILE_ATTEMPTS). Any other refusal
 * (a bad token, a file that isn't there) does: it would come back every day.
 */
export function isOutage(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  // What fetch throws when it gets no response. Octokit reports that as a 500.
  if (err instanceof TypeError && err.message === "fetch failed") return true;
  const { status, response } = err as { status?: unknown; response?: { headers?: Record<string, unknown> } };
  if (typeof status !== "number") return false;
  if (status === 429 || status >= 500) return true;
  // GitHub also answers 403 for its rate limits, as it does for a missing permission.
  const headers = response?.headers ?? {};
  return (
    status === 403 &&
    (headers["x-ratelimit-remaining"] === "0" || headers["retry-after"] !== undefined || /rate limit/i.test(err.message))
  );
}
