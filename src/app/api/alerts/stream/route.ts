import { buildAlertsResponse } from '@/lib/alertProviders';

export const dynamic = 'force-dynamic';

// SSE: push alert state every 15 s on a single connection instead of each
// client polling. The client falls back to REST polling if the stream fails
// (see useAlertFeed in hooks.ts).
//
// Lifecycle: the connection closes on client abort, after a hard max lifetime
// (so a half-open connection cannot live forever) and cleans up every timer.
const PUSH_INTERVAL_MS = 15_000;
const HEARTBEAT_INTERVAL_MS = 20_000;
const MAX_CONNECTION_MS = 30 * 60_000;

export async function GET(req: Request) {
  const key = new URL(req.url).searchParams.get('conflict');
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      let closed = false;
      let pushTimer: ReturnType<typeof setInterval> | null = null;
      let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
      let lifetimeTimer: ReturnType<typeof setTimeout> | null = null;

      const cleanup = () => {
        if (pushTimer) clearInterval(pushTimer);
        if (heartbeatTimer) clearInterval(heartbeatTimer);
        if (lifetimeTimer) clearTimeout(lifetimeTimer);
        pushTimer = null;
        heartbeatTimer = null;
        lifetimeTimer = null;
      };

      const close = () => {
        if (closed) return;
        closed = true;
        cleanup();
        req.signal.removeEventListener('abort', close);
        try {
          controller.close();
        } catch {
          // already closed
        }
      };

      const send = (payload: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(payload));
        } catch {
          close();
        }
      };

      const push = async () => {
        if (closed) return;
        try {
          const data = await buildAlertsResponse(key);
          send(`data: ${JSON.stringify(data)}\n\n`);
        } catch (err) {
          console.error('SSE alerts push error:', err);
          // Keep the connection alive; the client keeps its last known state.
          send(`event: degraded\ndata: ${JSON.stringify({ error: 'alerts_unavailable' })}\n\n`);
        }
      };

      req.signal.addEventListener('abort', close);

      await push();
      if (closed) return;

      pushTimer = setInterval(push, PUSH_INTERVAL_MS);
      heartbeatTimer = setInterval(() => send(': heartbeat\n\n'), HEARTBEAT_INTERVAL_MS);
      lifetimeTimer = setTimeout(close, MAX_CONNECTION_MS);
    },
    cancel() {
      // ReadableStream cancellation is handled by the abort listener; this is
      // a defensive no-op for runtimes that cancel without aborting.
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
