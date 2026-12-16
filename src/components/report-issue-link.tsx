"use client";

import { usePathname } from "next/navigation";

/** Plain anchor on purpose: a Next link would prefetch the route and mint a token. */
export function ReportIssueLink({ className }: { className: string }) {
  const pathname = usePathname();
  const screen = pathname.startsWith("/") && !pathname.startsWith("//") ? pathname : "";
  const href = screen ? `/api/report-link?screen=${encodeURIComponent(screen)}` : "/api/report-link";

  return (
    <a href={href} className={className}>
      Report an issue
    </a>
  );
}
