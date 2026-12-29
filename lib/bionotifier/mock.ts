import type { CommandState } from "@/lib/types";

/** Simulates delivery and acknowledgement on the local demo only. */
export function simulateCommandDelivery(advance: (state: CommandState) => void) {
  if (typeof window === "undefined") return;
  window.setTimeout(() => advance("delivered"), 500);
  window.setTimeout(() => advance("acknowledged"), 1250);
}
