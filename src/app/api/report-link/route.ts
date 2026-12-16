import "server-only";

import { connection, NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { reportDestination, safeScreen, signReportToken } from "@/lib/report-token";

const UNAVAILABLE_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Report an issue | Coupersville</title>
<style>
  body { margin: 0; font-family: ui-sans-serif, system-ui, sans-serif; background: #FFF8EC; color: #14231E; line-height: 1.6; }
  main { max-width: 32rem; margin: 4rem auto; padding: 0 1.25rem; }
  h1 { font-size: 1.75rem; letter-spacing: -0.015em; line-height: 1.2; color: #1F4D3F; }
  a { color: #1F4D3F; }
</style>
</head>
<body>
<main>
  <h1>We could not open the report form</h1>
  <p>Reporting is temporarily unavailable. Please try again later, or contact us and we will help.</p>
  <p><a href="/contact">Contact Coupersville</a></p>
  <p><a href="/">Back to home</a></p>
</main>
</body>
</html>`;

function unavailable() {
  return new NextResponse(UNAVAILABLE_HTML, {
    status: 503,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function redirectTo(url: URL) {
  const response = NextResponse.redirect(url, 302);
  response.headers.set("cache-control", "no-store");
  return response;
}

/**
 * Signed-in users are sent to the VICkey support queue.
 * REPORT_APP_SECRET stays on the server: it is never returned or logged.
 */
export async function GET(request: NextRequest) {
  await connection();
  const screen = safeScreen(request.nextUrl.searchParams.get("screen"));

  const user = await getSessionUser();
  if (!user) {
    const login = new URL("/login", request.url);
    const back = new URL("/api/report-link", request.url);
    if (screen) back.searchParams.set("screen", screen);
    login.searchParams.set("next", `${back.pathname}${back.search}`);
    return redirectTo(login);
  }

  const app = process.env.REPORT_APP_KEY?.trim() ?? "";
  const secret = process.env.REPORT_APP_SECRET?.trim() ?? "";
  const base = process.env.VICKEY_REPORT_URL?.trim() ?? "";
  const missing = [app ? null : "REPORT_APP_KEY", secret ? null : "REPORT_APP_SECRET", base ? null : "VICKEY_REPORT_URL"].filter(
    (name): name is string => name !== null,
  );
  if (missing.length > 0) {
    console.error(`report-link: missing ${missing.join(", ")}`);
    return unavailable();
  }

  const version = process.env.NEXT_PUBLIC_APP_VERSION?.trim() || undefined;
  const name = user.fullName?.trim() || undefined;

  try {
    const token = signReportToken({
      secret,
      app,
      sub: user.id,
      email: user.email ?? "",
      name,
      screen,
      version,
    });
    const destination = reportDestination(base, app, token);
    if (!destination) {
      console.error("report-link: VICKEY_REPORT_URL is not a valid URL");
      return unavailable();
    }
    return redirectTo(destination);
  } catch {
    console.error("report-link: could not build the report link");
    return unavailable();
  }
}
