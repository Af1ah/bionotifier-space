"use client";

import { Group, Text } from "@mantine/core";
import { IconUsers } from "@tabler/icons-react";
import { StateText } from "./StateText";

interface LiveOccupancyPillProps {
  inside: number;
  capacity: number;
  label: "Quiet" | "Moderate" | "Busy";
  color?: "teal" | "yellow" | "red";
  size?: "md" | "lg";
}

export function LiveOccupancyPill({
  inside,
  capacity,
  label,
  size = "lg",
}: LiveOccupancyPillProps) {
  return (
    <Group
      gap="sm"
      wrap="nowrap"
      px={size === "lg" ? "md" : "sm"}
      py={size === "lg" ? 8 : 6}
      style={{
        borderRadius: 10,
        border: "1px solid var(--bn-hairline)",
        backgroundColor: "var(--mantine-color-body)",
        display: "inline-flex",
      }}
    >
      <IconUsers size={size === "lg" ? 18 : 15} stroke={1.75} />
      <Text
        fw={700}
        size={size === "lg" ? "lg" : "sm"}
        className="bn-tabular"
        style={{ whiteSpace: "nowrap" }}
      >
        {inside} / {capacity}
      </Text>
      <Text c="dimmed" size={size === "lg" ? "sm" : "xs"} style={{ whiteSpace: "nowrap" }}>
        inside now
      </Text>
      <StateText value={label} />
    </Group>
  );
}
