import type { Enums } from "@/lib/supabase/database.types";

const BADGE = "badge border";

export function StatusBadge({ status }: { status: Enums<"business_status"> }) {
  if (status === "active") return <span className={`${BADGE} border-transparent`}>Active</span>;
  if (status === "suspended") return <span className={`${BADGE} badge-urgent border-transparent`}>Suspended</span>;
  return <span className={`${BADGE} border-line bg-cream-50 text-evergreen-900`}>Setting up</span>;
}

export function PlanBadge({ source, active }: { source: Enums<"subscription_source"> | null; active: boolean }) {
  if (!source) return <span className={`${BADGE} border-line bg-white text-evergreen-900`}>No plan</span>;
  if (!active) return <span className={`${BADGE} badge-urgent border-transparent`}>Plan ended</span>;
  return (
    <span className={`${BADGE} border-transparent bg-marigold-100 text-evergreen-900`}>{source === "complimentary" ? "Complimentary" : "Paid plan"}</span>
  );
}
