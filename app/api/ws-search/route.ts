import { NextRequest } from "next/server";
import WebSocket from "ws";

export async function POST(req: NextRequest) {
  const { wsUrl, idToken, payload } = (await req.json()) as {
    wsUrl?: string;
    idToken?: string;
    payload?: Record<string, unknown>;
  };

  const baseWs = (
    wsUrl ||
    process.env.API_WSS_ENDPOINT ||
    "wss://pp-api.aiqs.link"
  )
    .trim()
    .replace(/\/+$/, "");

  if (!idToken) {
    return new Response(
      JSON.stringify({ ok: false, error: "Missing idToken for WebSocket search" }),
      { status: 401, headers: { "Content-Type": "application/json" } }
    );
  }

  // Ensure token is injected inside request.token as required by UI-Search WebSocket API
  const enrichedPayload =
    payload && typeof payload === "object"
      ? {
          ...payload,
          request: {
            ...((payload.request as Record<string, unknown>) || {}),
            token: idToken,
          },
        }
      : payload;

  const rootOnly = baseWs.endsWith("/message")
    ? baseWs.replace(/\/message$/, "")
    : baseWs;
  const withMessage = baseWs.endsWith("/message") ? baseWs : `${baseWs}/message`;

  // Root WSS URL first (AWS API Gateway $connect), then query/path fallbacks
  const candidateUrls = Array.from(
    new Set([
      rootOnly,
      `${rootOnly}?token=${encodeURIComponent(idToken)}`,
      withMessage,
      `${withMessage}?token=${encodeURIComponent(idToken)}`,
    ])
  );

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (eventObj: Record<string, unknown>) => {
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(eventObj)}\n\n`)
          );
        } catch {
          // Controller already closed
        }
      };

      const runCandidate = (
        url: string,
        useAuthHeader: boolean
      ): Promise<boolean> =>
        new Promise((resolve) => {
          let opened = false;
          let receivedAnyFrame = false;
          let settled = false;
          let expectedSuppliersCount = 0;
          const completedSuppliers = new Set<string>();
          let idleTimer: ReturnType<typeof setTimeout> | null = null;
          const frames: unknown[] = [];

          const displayUrl = url.split("?")[0];

          const finish = (success: boolean, reasonText?: string) => {
            if (settled) return;
            settled = true;
            clearTimeout(maxTimer);
            if (idleTimer) clearTimeout(idleTimer);
            try {
              ws.close();
            } catch {
              // ignore
            }
            if (success) {
              sendEvent({
                type: "done",
                endpoint: displayUrl,
                expectedSuppliersCount,
                completedSuppliersCount: completedSuppliers.size,
                reason: reasonText || "All supplier responses received",
              });
            }
            resolve(success);
          };

          const resetIdleTimer = () => {
            if (idleTimer) clearTimeout(idleTimer);
            if (frames.length > 0) {
              idleTimer = setTimeout(() => {
                finish(
                  true,
                  `Completed (${completedSuppliers.size}${
                    expectedSuppliersCount > 0 ? `/${expectedSuppliersCount}` : ""
                  } suppliers responded)`
                );
              }, 16000);
            }
          };

          sendEvent({
            type: "status",
            message: `Connecting to ${displayUrl}${
              useAuthHeader ? " (Bearer)" : ""
            }...`,
          });

          const ws = useAuthHeader
            ? new WebSocket(url, {
                headers: { Authorization: `Bearer ${idToken}` },
              })
            : new WebSocket(url);

          const maxTimer = setTimeout(() => {
            if (receivedAnyFrame) {
              finish(true, "Completed at 60s stream window");
            } else {
              finish(false);
            }
          }, 60000);

          ws.on("open", () => {
            opened = true;
            sendEvent({
              type: "status",
              message: `Connected to ${displayUrl} • Streaming live supplier fares...`,
            });
            ws.send(JSON.stringify(enrichedPayload));
            resetIdleTimer();
          });

          ws.on("message", (raw) => {
            receivedAnyFrame = true;
            resetIdleTimer();

            try {
              let parsed: unknown = JSON.parse(raw.toString());
              if (typeof parsed === "string") {
                parsed = JSON.parse(parsed);
              }
              frames.push(parsed);

              const msg = parsed as Record<string, unknown>;
              const reqDetails = msg?.requestDetails as
                | { count?: string | number }
                | undefined;

              if (reqDetails?.count) {
                expectedSuppliersCount = Number(reqDetails.count) || 0;
                sendEvent({
                  type: "status",
                  message: `Hub triggered ${expectedSuppliersCount} supplier(s) • Streaming live fares...`,
                });
              }

              const resp = msg?.response as
                | {
                    supplierCode?: number | string;
                    hubUuid?: string;
                    content?: {
                      currentPage?: string | number;
                      totalPages?: string | number;
                    };
                  }
                | undefined;

              if (resp?.content) {
                const supKey = String(
                  resp.supplierCode ??
                    resp.hubUuid ??
                    completedSuppliers.size + 1
                );
                const curPage = Number(resp.content.currentPage || 1);
                const totPages = Number(resp.content.totalPages || 1);

                if (curPage >= totPages) {
                  completedSuppliers.add(supKey);
                }

                sendEvent({
                  type: "status",
                  message: `Supplier #${supKey} (Page ${curPage}/${totPages}) • ${
                    completedSuppliers.size
                  }${
                    expectedSuppliersCount > 0
                      ? `/${expectedSuppliersCount}`
                      : ""
                  } done`,
                });
              }

              sendEvent({
                type: "frame",
                endpoint: displayUrl,
                frame: parsed,
              });

              if (
                expectedSuppliersCount > 0 &&
                completedSuppliers.size >= expectedSuppliersCount
              ) {
                finish(
                  true,
                  `All ${expectedSuppliersCount} supplier(s) completed`
                );
              }
            } catch {
              const rawFrame = { rawMessage: raw.toString() };
              frames.push(rawFrame);
              sendEvent({
                type: "frame",
                endpoint: displayUrl,
                frame: rawFrame,
              });
            }
          });

          ws.on("error", () => {
            if (!opened && !receivedAnyFrame) {
              finish(false);
            } else {
              finish(receivedAnyFrame);
            }
          });

          ws.on("close", (code, reason) => {
            if (!opened && !receivedAnyFrame) {
              finish(false);
            } else {
              finish(
                true,
                `Closed (${code}${reason ? `: ${reason.toString()}` : ""})`
              );
            }
          });
        });

      // Try without extra headers first (standard API Gateway $connect), then with Authorization header
      for (const useHeader of [false, true]) {
        for (const candidate of candidateUrls) {
          const ok = await runCandidate(candidate, useHeader);
          if (ok) {
            controller.close();
            return;
          }
        }
      }

      sendEvent({
        type: "error",
        message: "Could not establish WebSocket stream on any endpoint variant.",
      });
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}