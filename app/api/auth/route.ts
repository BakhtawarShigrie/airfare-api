import { NextRequest, NextResponse } from "next/server";

interface ExtractedAuthTokens {
  idToken: string;
  accessToken: string;
  expiresIn: number;
  agencyCode?: string;
}

function cleanEnvVal(val: string | undefined): string {
  if (!val) return "";
  return val.trim().replace(/^["']|["']$/g, "");
}

function decodeAgencyCodeFromJwt(jwt: string): string {
  try {
    const parts = jwt.split(".");
    if (parts.length < 2) return "";
    const payloadB64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const jsonStr = Buffer.from(payloadB64, "base64").toString("utf8");
    const claims = JSON.parse(jsonStr) as Record<string, unknown>;
    const node = claims["custom:creatednode"] || claims["agencyCode"];
    return typeof node === "string" ? node.trim() : "";
  } catch {
    return "";
  }
}

function extractTokensFromResponse(payload: unknown): ExtractedAuthTokens | null {
  if (!payload || typeof payload !== "object") return null;
  const root = payload as Record<string, unknown>;
  const dataObj = (
    root.data && typeof root.data === "object" ? root.data : root
  ) as Record<string, unknown>;

  const authResult = (
    dataObj.authenticationResult ||
    dataObj.AuthenticationResult ||
    dataObj
  ) as Record<string, unknown>;

  const idToken =
    (typeof authResult.idToken === "string" && authResult.idToken) ||
    (typeof authResult.id_token === "string" && authResult.id_token) ||
    (typeof authResult.IdToken === "string" && authResult.IdToken) ||
    (typeof dataObj.idToken === "string" && dataObj.idToken) ||
    (typeof dataObj.id_token === "string" && dataObj.id_token) ||
    "";

  const accessToken =
    (typeof authResult.accessToken === "string" && authResult.accessToken) ||
    (typeof authResult.access_token === "string" && authResult.access_token) ||
    (typeof authResult.AccessToken === "string" && authResult.AccessToken) ||
    (typeof dataObj.accessToken === "string" && dataObj.accessToken) ||
    (typeof dataObj.access_token === "string" && dataObj.access_token) ||
    "";

  const expiresIn = Number(
    authResult.expiresIn || authResult.expires_in || dataObj.expires_in || 3600
  );

  if (!idToken) return null;
  const agencyCode = decodeAgencyCodeFromJwt(idToken);
  return { idToken, accessToken, expiresIn, agencyCode };
}

function extractDetailedError(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";
  const root = payload as Record<string, unknown>;
  const dataObj =
    root.data && typeof root.data === "object"
      ? (root.data as Record<string, unknown>)
      : {};

  const parts = [
    root.message,
    root.errorMessage,
    root.error,
    dataObj.message,
    dataObj.errorMessage,
    dataObj.error,
  ]
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .map((v) => v.trim());

  return Array.from(new Set(parts)).join(" — ");
}

export async function POST(req: NextRequest) {
  const startedAt = Date.now();

  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, string>;
    const action: "signin" | "refresh" =
      body.action === "refresh" ? "refresh" : "signin";

    const authBaseUrl = (
      cleanEnvVal(body.authBaseUrl) ||
      cleanEnvVal(process.env.API_AUTH_ENDPOINT) ||
      "https://pp-auth-api.aiqs.link/auth/cognito"
    ).replace(/\/+$/, "");

    const restBaseUrl = (
      cleanEnvVal(process.env.API_REST_ENDPOINT) || "https://pp-api.aiqs.link"
    ).replace(/\/+$/, "");

    const rawWs =
      cleanEnvVal(process.env.API_WSS_ENDPOINT) ||
      "wss://pp-api.aiqs.link/message";
    const wsUrl = rawWs.replace(/\/+$/, "").endsWith("/message")
      ? rawWs.replace(/\/+$/, "")
      : `${rawWs.replace(/\/+$/, "")}/message`;

    const clientId =
      cleanEnvVal(body.clientId) ||
      cleanEnvVal(process.env.API_CLIENT_ID) ||
      cleanEnvVal(process.env.NEXT_PUBLIC_API_CLIENT_ID);
    const username =
      cleanEnvVal(body.username) ||
      cleanEnvVal(process.env.API_USERNAME) ||
      cleanEnvVal(process.env.NEXT_PUBLIC_API_USERNAME);
    const password =
      cleanEnvVal(body.password) ||
      cleanEnvVal(process.env.API_PASSWORD) ||
      cleanEnvVal(process.env.NEXT_PUBLIC_API_PASSWORD);

    const publicEnv = {
      authBaseUrl,
      restBaseUrl,
      wsUrl,
      hasEnvCredentials: Boolean(clientId && username && password),
    };

    if (!clientId || (action === "signin" && (!username || !password))) {
      return NextResponse.json(
        {
          ok: false,
          status: 400,
          durationMs: Date.now() - startedAt,
          error:
            "Missing API_CLIENT_ID / API_USERNAME / API_PASSWORD on Vercel. Ensure they are enabled for Production & Preview, then click Redeploy in Vercel Dashboard (or enter them in 'Hub & Creds').",
          publicEnv,
        },
        { status: 400 }
      );
    }

    if (action === "refresh") {
      const accessToken = cleanEnvVal(body.accessToken);
      const path = "/custom/user/token/get/accessToken";
      const primaryUrl = `${authBaseUrl}${path}`;
      const requestPayload = { accessToken, clientId };

      let upstreamRes = await fetch(primaryUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestPayload),
        cache: "no-store",
      });

      let usedUrl = primaryUrl;
      if (upstreamRes.status === 404 && authBaseUrl.endsWith("/auth/cognito")) {
        const fallbackUrl = `${authBaseUrl.replace(/\/auth\/cognito$/, "")}${path}`;
        upstreamRes = await fetch(fallbackUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(requestPayload),
          cache: "no-store",
        });
        usedUrl = fallbackUrl;
      }

      const durationMs = Date.now() - startedAt;
      const rawText = await upstreamRes.text();
      let data: unknown = rawText;
      try {
        data = JSON.parse(rawText);
      } catch {
        // Keep raw text
      }

      return NextResponse.json({
        ok: upstreamRes.ok,
        status: upstreamRes.status,
        durationMs,
        endpoint: usedUrl,
        requestPayload,
        responsePayload: data,
        extractedTokens: extractTokensFromResponse(data),
        error: upstreamRes.ok ? undefined : extractDetailedError(data),
        publicEnv,
      });
    }

    // Default: USER_PASSWORD_AUTH Sign-In
    const signInPath = "/client/user/signin/initiate";
    const primaryUrl = `${authBaseUrl}${signInPath}`;
    const requestPayload = {
      clientId,
      authFlow: "USER_PASSWORD_AUTH",
      authParameters: {
        USERNAME: username,
        PASSWORD: password,
      },
    };

    let upstreamRes = await fetch(primaryUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(requestPayload),
      cache: "no-store",
    });

    let usedUrl = primaryUrl;
    if (upstreamRes.status === 404 && authBaseUrl.endsWith("/auth/cognito")) {
      const fallbackUrl = `${authBaseUrl.replace(/\/auth\/cognito$/, "")}${signInPath}`;
      upstreamRes = await fetch(fallbackUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestPayload),
        cache: "no-store",
      });
      usedUrl = fallbackUrl;
    }

    const durationMs = Date.now() - startedAt;
    const rawText = await upstreamRes.text();
    let data: unknown = rawText;
    try {
      data = JSON.parse(rawText);
    } catch {
      // Keep raw text
    }

    return NextResponse.json({
      ok: upstreamRes.ok,
      status: upstreamRes.status,
      durationMs,
      endpoint: usedUrl,
      requestPayload,
      responsePayload: data,
      extractedTokens: extractTokensFromResponse(data),
      error: upstreamRes.ok ? undefined : extractDetailedError(data),
      publicEnv,
    });
  } catch (err: unknown) {
    const durationMs = Date.now() - startedAt;
    const message = err instanceof Error ? err.message : "Auth proxy error";
    return NextResponse.json(
      {
        ok: false,
        status: 502,
        durationMs,
        error: message,
        responsePayload: { error: message },
      },
      { status: 502 }
    );
  }
}