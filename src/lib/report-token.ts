import { createHmac, randomBytes } from "node:crypto";

/** VICkey accepts at most 30 minutes. Links expire after 15. */
const TOKEN_TTL_SECONDS = 900;

export type ReportTokenInput = {
  secret: string;
  app: string;
  sub: string;
  email: string;
  /** At least 8 characters. Generated when omitted. */
  jti?: string;
  /** Unix seconds. Defaults to now. */
  now?: number;
  name?: string;
  screen?: string;
  version?: string;
};

/**
 * Signed handoff token for the VICkey report queue.
 *
 * This is not a JWT. There is no header segment.
 * part1 = base64url(UTF-8 JSON), no padding.
 * sig = base64url(HMAC-SHA256(key = secret, message = part1 as text)), no padding.
 * token = part1 + "." + sig
 */
export function signReportToken(input: ReportTokenInput): string {
  if (!input.secret || !input.app || !input.sub) {
    throw new Error("report token is missing required fields");
  }

  const iat = input.now ?? Math.floor(Date.now() / 1000);
  const jti = input.jti ?? randomBytes(16).toString("hex");
  if (jti.length < 8) {
    throw new Error("report token jti is too short");
  }

  const payload: Record<string, string | number> = {
    app: input.app,
    sub: input.sub,
    email: input.email,
    jti,
    iat,
    exp: iat + TOKEN_TTL_SECONDS,
  };
  if (input.name) payload.name = input.name;
  if (input.screen) payload.screen = input.screen;
  if (input.version) payload.version = input.version;

  const part1 = base64url(Buffer.from(JSON.stringify(payload), "utf8"));
  const sig = base64url(createHmac("sha256", input.secret).update(part1, "utf8").digest());
  return `${part1}.${sig}`;
}

/** Keep only an in-app path. Drop open-redirect and control-character values. */
export function safeScreen(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  const screen = value.trim();
  if (screen.length === 0 || screen.length > 300) return undefined;
  if (!screen.startsWith("/") || screen.startsWith("//") || screen.startsWith("/\\")) return undefined;
  if (screen.includes("\\") || screen.includes("://")) return undefined;
  if (/[\u0000-\u001F\u007F]/.test(screen)) return undefined;
  return screen;
}

/** VICKEY_REPORT_URL + /report?app=&token= */
export function reportDestination(base: string, app: string, token: string): URL | null {
  let root: URL;
  try {
    root = new URL(base);
  } catch {
    return null;
  }
  if (root.protocol !== "https:" && root.protocol !== "http:") return null;
  const path = root.pathname.replace(/\/+$/, "");
  const dest = new URL(root.origin);
  dest.pathname = `${path}/report`;
  dest.searchParams.set("app", app);
  dest.searchParams.set("token", token);
  return dest;
}

function base64url(data: Buffer): string {
  return data.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
