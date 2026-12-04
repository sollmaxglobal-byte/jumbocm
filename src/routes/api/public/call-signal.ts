import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const bodySchema = z.object({
  topic: z.string().max(80),
  callId: z.string().max(80),
  conversationId: z.string().max(80).optional(),
  type: z.literal("decline"),
  token: z.string().max(200),
});

const TOPIC = /^support-calls-(admins|user-[0-9a-fA-F-]{36})$/;

/**
 * Called by the service worker when the callee taps "Decline" on a call
 * notification. The app never opens, so the caller is told over Realtime that
 * the call was rejected instead of ringing for a minute.
 */
export const Route = createFileRoute("/api/public/call-signal")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: z.infer<typeof bodySchema>;
        try {
          body = bodySchema.parse(await request.json());
        } catch {
          return new Response(JSON.stringify({ error: "Invalid payload" }), {
            status: 400,
            headers: { "content-type": "application/json" },
          });
        }

        if (!TOPIC.test(body.topic)) {
          return new Response(JSON.stringify({ error: "Unknown call channel" }), {
            status: 400,
            headers: { "content-type": "application/json" },
          });
        }

        const { verifyCallToken, broadcastCallSignal } = await import("@/lib/call-signal.server");
        if (!verifyCallToken(body.topic, body.callId, body.token)) {
          return new Response(JSON.stringify({ error: "Unauthorized" }), {
            status: 401,
            headers: { "content-type": "application/json" },
          });
        }

        try {
          await broadcastCallSignal(body.topic, {
            callId: body.callId,
            conversationId: body.conversationId ?? "",
            signal: { type: "decline" },
          });
        } catch (error) {
          return new Response(JSON.stringify({ error: (error as Error).message }), {
            status: 502,
            headers: { "content-type": "application/json" },
          });
        }

        return new Response(JSON.stringify({ ok: true }), {
          headers: { "content-type": "application/json" },
        });
      },
    },
  },
});
