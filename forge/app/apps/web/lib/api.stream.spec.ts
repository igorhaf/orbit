import assert from "node:assert/strict";
import { test } from "node:test";
import { streamEvents } from "./api-client";

test("streamEvents parses split UTF-8 SSE frames and preserves event order", async () => {
  const previous = globalThis.fetch;
  const encoder = new TextEncoder();
  globalThis.fetch = async () => new Response(new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode("data: {\"type\":\"delta\",\"text\":\"Ol\"}\r\n\r"));
      controller.enqueue(encoder.encode("\ndata: {\"type\":\"done\",\"text\":\"á\"}\n\n"));
      controller.close();
    },
  }), { status: 200, headers: { "Content-Type": "text/event-stream" } });
  try {
    const events: Array<{type:string;text?:string}> = [];
    await streamEvents("/assistant/stream", { message: "x" }, event => events.push(event));
    assert.deepEqual(events, [{ type: "delta", text: "Ol" }, { type: "done", text: "á" }]);
  } finally { globalThis.fetch = previous; }
});

test("streamEvents surfaces API errors instead of parsing an error body as SSE", async () => {
  const previous = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ message: "Sem permissão." }), { status: 403, headers: { "Content-Type": "application/json" } });
  try { await assert.rejects(() => streamEvents("/assistant/stream", {}, () => undefined), /Sem permissão/); }
  finally { globalThis.fetch = previous; }
});
