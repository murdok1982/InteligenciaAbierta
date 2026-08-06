import { buildAlertsResponse } from '@/lib/alertProviders';

export const dynamic = 'force-dynamic';

// SSE: empuja el estado de alertas cada 15 s en una única conexión,
// en lugar de que cada cliente haga polling. El cliente cae a polling
// si el stream falla (ver useAlertFeed en hooks.ts).
const PUSH_INTERVAL_MS = 15_000;

export async function GET(req: Request) {
  const key = new URL(req.url).searchParams.get('conflict');
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      let closed = false;

      const push = async () => {
        if (closed) return;
        try {
          const data = await buildAlertsResponse(key);
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        } catch (err) {
          console.error('SSE alerts push error:', err);
        }
      };

      const close = () => {
        if (closed) return;
        closed = true;
        clearInterval(id);
        try { controller.close(); } catch { /* ya cerrado */ }
      };

      req.signal.addEventListener('abort', close);

      await push();
      const id = setInterval(push, PUSH_INTERVAL_MS);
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
