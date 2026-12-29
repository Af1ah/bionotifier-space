"use client";

import { useState } from "react";
import { Button } from "@mantine/core";
import { demoMode } from "@/lib/data/mode";
import { liveAction, reportAction } from "@/lib/data/actions";
import { requestDemoRenewal } from "@/lib/demo/store";

export function RenewButton() {
  const [loading, setLoading] = useState(false);
  async function renew() {
    setLoading(true);
    try {
      await reportAction(async () => {
        if (!demoMode) return liveAction("/api/memberships/renew");
        requestDemoRenewal();
        return { message: "Renewal requested. Check Payments for the amount due." };
      });
    } finally {
      setLoading(false);
    }
  }

  return <Button size="sm" loading={loading} onClick={renew}>Renew membership</Button>;
}
