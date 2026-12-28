import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";

import type { Env } from "./env";

export interface AccessIdentity {
  email: string;
}

export class AccessError extends Error {
  status: number;

  constructor(message: string, status = 403) {
    super(message);
    this.status = status;
  }
}

function readToken(request: Request): string | null {
  const header = request.headers.get("Cf-Access-Jwt-Assertion");
  if (header) {
    return header;
  }
  const cookie = request.headers.get("Cookie") ?? "";
  const match = cookie.match(/(?:^|;\s*)CF_Authorization=([^;]+)/);
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

function normalizeEmail(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export async function requireAccess(request: Request, env: Env): Promise<AccessIdentity> {
  if (env.ACCESS_BYPASS === "true") {
    return { email: "local@localhost" };
  }

  const teamDomain = env.TEAM_DOMAIN?.trim();
  const audience = env.POLICY_AUD?.trim();
  if (!teamDomain || !audience) {
    throw new AccessError("Access の検証設定がありません", 403);
  }

  const token = readToken(request);
  if (!token) {
    throw new AccessError("Cloudflare Access の認証が必要です", 403);
  }

  let payload: JWTPayload;
  try {
    const jwks = createRemoteJWKSet(
      new URL(`${teamDomain.replace(/\/$/, "")}/cdn-cgi/access/certs`),
    );
    const verified = await jwtVerify(token, jwks, {
      issuer: teamDomain.replace(/\/$/, ""),
      audience,
    });
    payload = verified.payload;
  } catch {
    throw new AccessError("Cloudflare Access のトークンが無効です", 403);
  }

  const email = normalizeEmail(payload.email);
  const allowed = normalizeEmail(env.ALLOWED_EMAIL);
  if (!allowed) {
    throw new AccessError("許可メールが設定されていません", 403);
  }
  if (email !== allowed) {
    throw new AccessError("このアカウントにはアクセス権がありません", 403);
  }

  return { email: email || "authenticated" };
}
