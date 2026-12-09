import { getHub } from "@/lib/heos-hub";

// Server-Sent Events: full state on connect and on every change, plus progress ticks.
export async function GET(req: Request) {
  const hub = getHub();
  const enc = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream({
    start(controller) {
      const write = (s: string) => {
        try {
          controller.enqueue(enc.encode(s));
        } catch {
          cleanup();
        }
      };
      const send = (event: string) => (data: unknown) => write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      const handlers = {
        state: send("state"),
        progress: send("progress"),
        queue: send("queue"),
        toast: send("toast"),
      };
      write("retry: 2000\n\n");
      handlers.state(hub.state);
      for (const [e, h] of Object.entries(handlers)) hub.on(e, h);
      const ping = setInterval(() => write(": ping\n\n"), 20000);
      cleanup = () => {
        clearInterval(ping);
        for (const [e, h] of Object.entries(handlers)) hub.off(e, h);
      };
      req.signal.addEventListener("abort", () => {
        cleanup();
        try {
          controller.close();
        } catch {}
      });
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream",
      "cache-control": "no-store, no-transform",
      connection: "keep-alive",
      "x-accel-buffering": "no",
    },
  });
}
