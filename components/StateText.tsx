"use client";

/**
 * Plain, calm sentence-case status text (bio-lite DESIGN.md §3).
 * Never renders rounded ALL-CAPS pills or colored dots.
 */
const LABELS: Record<string, { text: string; tone: "ok" | "warn" | "err" | "muted" }> = {
  active: { text: "Active", tone: "ok" },
  online: { text: "Online", tone: "ok" },
  ready: { text: "Ready", tone: "ok" },
  sent: { text: "Sent", tone: "ok" },
  synced: { text: "Synced", tone: "ok" },
  paid: { text: "Paid", tone: "ok" },
  approved: { text: "Approved", tone: "ok" },
  acknowledged: { text: "Acknowledged", tone: "ok" },
  healthy: { text: "Healthy", tone: "ok" },

  pending: { text: "Pending", tone: "warn" },
  paused: { text: "Paused", tone: "warn" },
  suspended: { text: "Suspended", tone: "warn" },
  expiring_soon: { text: "Expiring soon", tone: "warn" },
  queued: { text: "Queued", tone: "warn" },
  delivered: { text: "Delivered", tone: "warn" },
  awaiting_data: { text: "Awaiting data", tone: "warn" },
  planned: { text: "Pending (later)", tone: "warn" },
  stale: { text: "Stale (>5m)", tone: "warn" },

  failed: { text: "Failed", tone: "err" },
  rejected: { text: "Rejected", tone: "err" },
  expired: { text: "Expired", tone: "err" },
  outcome_unknown: { text: "Outcome unknown", tone: "err" },
  blocked: { text: "Blocked", tone: "err" },

  archived: { text: "Archived", tone: "muted" },
  revoked: { text: "Revoked", tone: "muted" },
  offline: { text: "Offline", tone: "muted" },
  cancelled: { text: "Cancelled", tone: "muted" },
  quiet: { text: "Quiet", tone: "ok" },
  moderate: { text: "Moderate", tone: "warn" },
  busy: { text: "Busy", tone: "err" },
};

export function StateText({ value, label }: { value: string; label?: string }) {
  const key = value.toLowerCase().trim();
  const entry = LABELS[key] ?? {
    text: value.charAt(0).toUpperCase() + value.slice(1).replace(/_/g, " "),
    tone: "muted" as const,
  };

  return <span className={`bn-state bn-state-${entry.tone}`}>{label ?? entry.text}</span>;
}
