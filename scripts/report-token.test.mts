import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import { reportDestination, safeScreen, signReportToken } from "../src/lib/report-token.ts";

const SECRET = "known-test-secret";

function base64url(data: Buffer): string {
  return data.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

test("token is base64url(payload).base64url(HMAC-SHA256 of that text)", () => {
  const token = signReportToken({
    secret: SECRET,
    app: "coopersville",
    sub: "user-1",
    email: "ada@example.com",
    jti: "abcd1234",
    now: 1_700_000_000,
    name: "Ada Lovelace",
    screen: "/account",
    version: "0.1.0",
  });

  const parts = token.split(".");
  assert.equal(parts.length, 2);
  const [part1, sig] = parts;
  assert.match(part1, /^[A-Za-z0-9_-]+$/);
  assert.match(sig, /^[A-Za-z0-9_-]+$/);
  assert.equal(part1.includes("="), false);
  assert.equal(sig.includes("="), false);
  assert.equal(token.includes(SECRET), false);

  const expectedSig = base64url(createHmac("sha256", SECRET).update(part1, "utf8").digest());
  assert.equal(sig, expectedSig);

  const payload = JSON.parse(Buffer.from(part1, "base64url").toString("utf8")) as Record<string, unknown>;
  assert.deepEqual(payload, {
    app: "coopersville",
    sub: "user-1",
    email: "ada@example.com",
    jti: "abcd1234",
    iat: 1_700_000_000,
    exp: 1_700_000_900,
    name: "Ada Lovelace",
    screen: "/account",
    version: "0.1.0",
  });
  assert.equal((payload.exp as number) - (payload.iat as number), 900);
});

test("optional fields are left out, and each link gets its own jti", () => {
  const token = signReportToken({
    secret: SECRET,
    app: "coopersville",
    sub: "user-2",
    email: "",
    now: 1_700_000_100,
  });
  const part1 = token.split(".")[0];
  const payload = JSON.parse(Buffer.from(part1, "base64url").toString("utf8")) as Record<string, unknown>;
  assert.equal(payload.email, "");
  assert.equal("name" in payload, false);
  assert.equal("screen" in payload, false);
  assert.equal("version" in payload, false);
  assert.equal(typeof payload.jti, "string");
  assert.ok((payload.jti as string).length >= 8);

  const again = signReportToken({
    secret: SECRET,
    app: "coopersville",
    sub: "user-2",
    email: "",
    now: 1_700_000_100,
  });
  assert.notEqual(token.split(".")[0], again.split(".")[0]);
});

test("a changed payload text no longer matches the signature", () => {
  const token = signReportToken({
    secret: SECRET,
    app: "coopersville",
    sub: "user-1",
    email: "ada@example.com",
    jti: "abcd1234",
    now: 1_700_000_000,
  });
  const [part1, sig] = token.split(".");
  const tampered = `${part1.slice(0, -1)}${part1.endsWith("A") ? "B" : "A"}`;
  const recomputed = base64url(createHmac("sha256", SECRET).update(tampered, "utf8").digest());
  assert.notEqual(recomputed, sig);
});

test("screen accepts in-app paths only", () => {
  assert.equal(safeScreen("/account"), "/account");
  assert.equal(safeScreen(" /coupon/abc "), "/coupon/abc");
  assert.equal(safeScreen("//vickey.opalquality.com"), undefined);
  assert.equal(safeScreen("https://example.com"), undefined);
  assert.equal(safeScreen("/\\evil"), undefined);
  assert.equal(safeScreen(""), undefined);
  assert.equal(safeScreen(null), undefined);
});

test("report URL is the configured origin plus /report", () => {
  const dest = reportDestination("https://vickey.opalquality.com/", "coopersville", "part.sig");
  assert.ok(dest);
  assert.equal(dest.origin, "https://vickey.opalquality.com");
  assert.equal(dest.pathname, "/report");
  assert.equal(dest.searchParams.get("app"), "coopersville");
  assert.equal(dest.searchParams.get("token"), "part.sig");
  assert.equal(reportDestination("not a url", "coopersville", "part.sig"), null);
  assert.equal(reportDestination("javascript:alert(1)", "coopersville", "part.sig"), null);
});
