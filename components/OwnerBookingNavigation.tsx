"use client";

import Link from "next/link";
import { Button, Group } from "@mantine/core";

export function OwnerBookingNavigation({ current }: { current: "bookings" | "memberships" }) {
  return (
    <Group component="nav" aria-label="Bookings and memberships" gap="xs">
      <Button component={Link} href="/owner/bookings"
        aria-current={current === "bookings" ? "page" : undefined}
        size="xs" variant={current === "bookings" ? "filled" : "default"}>
        Bookings
      </Button>
      <Button component={Link} href="/owner/memberships"
        aria-current={current === "memberships" ? "page" : undefined}
        size="xs" variant={current === "memberships" ? "filled" : "default"}>
        Memberships
      </Button>
    </Group>
  );
}
