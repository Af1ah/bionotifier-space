"use client";

import { useState } from "react";
import { Button } from "@mantine/core";
import { renewMembership } from "@/lib/data/actions";

export function RenewButton() {
  const [loading, setLoading] = useState(false);
  async function renew() {
    setLoading(true);
    try {
      await renewMembership();
    } finally {
      setLoading(false);
    }
  }

  return <Button size="sm" loading={loading} onClick={renew}>Renew membership</Button>;
}
