"use client";

import { readOccupancy, useSpaceState } from "@/lib/data/space";

import Link from "next/link";
import { Alert, Button, Card, Group, Stack, Text, Title } from "@mantine/core";
import { IconAlertTriangle, IconQrcode } from "@tabler/icons-react";
import { useNowMs } from "@/lib/demo/store";
import { RenewButton } from "@/components/RenewButton";
import { LiveOccupancyPill } from "@/components/LiveOccupancyPill";
import { SyncStatusBadge } from "@/components/SyncStatusBadge";

export default function ClientHomePage() {
  const state = useSpaceState();
  const nowMs = useNowMs();
  const occ = readOccupancy(state);

  const member =
    state.memberships.find((m) => m.userId === state.activeClientUserId);
  const booking =
    state.bookings.find((b) => b.userId === state.activeClientUserId);

  const daysLeft =
    member && nowMs !== null
      ? Math.max(0, Math.ceil((new Date(member.validUntil).getTime() - nowMs) / (24 * 60 * 60 * 1000)))
      : 4;

  return (
    <Stack gap="md">
      <Stack gap={2}>
        <Text size="sm" c="dimmed">
          Welcome back, {member?.userName ?? "Member"}
        </Text>
        <Title order={2}>{state.venueName}</Title>
      </Stack>

      <Card padding="lg">
        <Stack gap="sm" align="flex-start">
          <Text size="xs" fw={700} tt="uppercase" c="dimmed">
            Live Crowd
          </Text>
          <LiveOccupancyPill
            inside={occ.inside}
            capacity={occ.capacity}
            label={occ.label}
            color={occ.color}
            size="lg"
          />
          <Text size="xs" c="dimmed">
            Powered by real-time eSSL IN/OUT punch webhooks.
          </Text>
        </Stack>
      </Card>

      {member && member.status !== "revoked" && nowMs !== null && daysLeft <= 5 && (
        <Alert
          color="yellow"
          title="Renewal reminder"
          icon={<IconAlertTriangle size={18} />}
        >
          <Group justify="space-between" align="center" wrap="wrap">
            <Text size="sm">
              Your access expires in{" "}
              <strong className="bn-tabular">{daysLeft} day(s)</strong>. Renew before expiry to
              keep seamless flap barrier entry.
            </Text>
            <RenewButton />
          </Group>
        </Alert>
      )}

      <Card>
        <Group justify="space-between" align="center" wrap="wrap">
          <Stack gap={6}>
            <Text fw={600}>Active Pass &amp; Barrier Sync</Text>
            <SyncStatusBadge status={booking?.deviceSyncStatus ?? "pending"} />
            <Text size="xs" c="dimmed" ff="monospace">
              Terminal PIN: {member?.bionotifierUid || "Pending"}
            </Text>
          </Stack>
          <Button component={Link} href="/app/pass" leftSection={<IconQrcode size={16} />}>
            View access pass
          </Button>
        </Group>
      </Card>
    </Stack>
  );
}
