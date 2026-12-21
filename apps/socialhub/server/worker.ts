import type {PublishQueue} from './queue.ts';
import type {WebhookService} from './webhooks.ts';

export interface WorkerOptions {
  queue: PublishQueue;
  webhooks: WebhookService;
  intervalMs?: number;
  enabled?: boolean;
  onError?: (error: unknown) => void;
  onTick?: (result: {claimed: number; webhooks: number}) => void;
}

export interface WorkerHandle {
  tick: () => Promise<{claimed: number; webhooks: number}>;
  stop: () => Promise<void>;
  readonly enabled: boolean;
}

/**
 * The scheduler loop.
 *
 * One pass = recover stale leases, claim due deliveries, publish them, then flush
 * webhook deliveries. Passes never overlap, so a slow provider cannot pile up work.
 * `tick()` is also exposed over HTTP for deployments that prefer cron.
 */
export function startWorker(opts: WorkerOptions): WorkerHandle {
  const enabled = opts.enabled !== false;
  let timer: ReturnType<typeof setInterval> | undefined;
  let active: Promise<{claimed: number; webhooks: number}> | null = null;

  const tick = async () => {
    const queueResult = await opts.queue.tick({limit: 20, concurrency: 4});
    const webhookResult = await opts.webhooks.deliverPending(20);
    const result = {claimed: queueResult.claimed, webhooks: webhookResult.delivered};
    opts.onTick?.(result);
    return result;
  };

  const run = () => {
    if (active) return active;
    active = tick()
      .catch((error) => {
        opts.onError?.(error);
        return {claimed: 0, webhooks: 0};
      })
      .finally(() => {
        active = null;
      });
    return active;
  };

  if (enabled) {
    timer = setInterval(() => void run(), Math.max(opts.intervalMs ?? 5000, 500));
    timer.unref();
  }

  return {
    enabled,
    tick: () => run(),
    async stop() {
      if (timer) clearInterval(timer);
      timer = undefined;
      await active;
    },
  };
}
