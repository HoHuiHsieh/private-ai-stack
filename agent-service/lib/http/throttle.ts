/**
 * Request spacing for outbound API clients. Each client creates one throttle, so all
 * concurrent calls from that client share a single queue and respect the rate limit.
 * State is per process; with one agent-service replica that is the whole limit.
 */

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function createThrottle(): (minIntervalMs: number) => Promise<void> {
  let queue: Promise<void> = Promise.resolve();
  let lastStart = 0;

  return (minIntervalMs: number) => {
    const slot = queue.then(async () => {
      const wait = lastStart + minIntervalMs - Date.now();
      if (wait > 0) await sleep(wait);
      lastStart = Date.now();
    });
    queue = slot.catch(() => undefined);
    return slot;
  };
}
