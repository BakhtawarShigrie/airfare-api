import { NextRequest, NextResponse } from "next/server";

const ALLOWED_HOSTS = [
  "https://pp-auth-api.aiqs.link",
  "https://auth-api.aiqs.link",
  "https://pp-api.aiqs.link",
  "https://api.aiqs.link",
];

export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  try {
    const { targetUrl, method = "POST", headers = {}, body } = await req.json();

    if (!targetUrl || !ALLOWED_HOSTS.some((prefix) => targetUrl.startsWith(prefix))) {
      return NextResponse.json(
        { error: "Invalid or disallowed targetUrl", targetUrl },
        { status: 400 }
      );
    }

    const upstreamRes = await fetch(targetUrl, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...headers,
      },
      body: body !== undefined ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined,
      cache: "no-store",
    });

    const durationMs = Date.now() - startedAt;
    const rawText = await upstreamRes.text();
    let parsed: unknown = rawText;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      // Keep rawText if non-JSON
    }

    return NextResponse.json({
      ok: upstreamRes.ok,
      status: upstreamRes.status,
      durationMs,
      data: parsed,
      rawText,
    });
  } catch (err: unknown) {
    const durationMs = Date.now() - startedAt;
    const message = err instanceof Error ? err.message : "Proxy network failure";
    return NextResponse.json(
      { ok: false, status: 502, durationMs, error: message, data: { error: message } },
      { status: 502 }
    );
  }
}