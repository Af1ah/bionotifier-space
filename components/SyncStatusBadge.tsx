"use client";

import { Group } from "@mantine/core";
import { IconAlertCircle, IconCheck, IconClock } from "@tabler/icons-react";
import type { EnrollmentSyncStatus } from "@/lib/types";
import { StateText } from "./StateText";

interface SyncStatusBadgeProps {
  status: EnrollmentSyncStatus;
  deviceName?: string;
}

export function SyncStatusBadge({
  status,
  deviceName = "Main Flap Barrier",
}: SyncStatusBadgeProps) {
  if (status === "synced") {
    return (
      <Group gap={6} wrap="nowrap">
        <span className="bn-badge-icon-enter" style={{ display: "inline-flex" }}>
          <IconCheck size={14} stroke={2} />
        </span>
        <StateText value="synced" label={`Synced to ${deviceName}`} />
      </Group>
    );
  }

  if (status === "failed") {
    return (
      <Group gap={6} wrap="nowrap">
        <IconAlertCircle size={14} stroke={1.9} />
        <StateText value="failed" label="Sync failed" />
      </Group>
    );
  }

  return (
    <Group gap={6} wrap="nowrap">
      <IconClock size={14} stroke={1.9} />
      <StateText value="pending" label="Pending device sync" />
    </Group>
  );
}
