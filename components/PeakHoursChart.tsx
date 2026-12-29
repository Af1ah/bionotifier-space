"use client";

import type { CSSProperties } from "react";
import { Box, Group, Text } from "@mantine/core";

interface PeakHourDatum {
  hour: number;
  label: string;
  count: number;
}

export function PeakHoursChart({ data }: { data: PeakHourDatum[] }) {
  const maxCount = Math.max(1, ...data.map((d) => d.count));

  return (
    <Box>
      <Group gap={6} align="flex-end" wrap="nowrap" style={{ height: 112 }}>
        {data.map((item) => {
          const ratio = Math.max(0.04, item.count / maxCount);
          const barStyle = {
            "--bn-bar-ratio": String(ratio),
            backgroundColor:
              item.count === maxCount && item.count > 0
                ? "var(--mantine-color-text)"
                : "var(--mantine-color-default-border)",
            borderRadius: "4px 4px 2px 2px",
          } as CSSProperties;

          return (
            <Box
              key={item.hour}
              style={{
                flex: 1,
                height: "100%",
                display: "flex",
                flexDirection: "column",
                justifyContent: "flex-end",
                alignItems: "center",
                gap: 4,
              }}
            >
              <Text size="xs" c="dimmed" className="bn-tabular" style={{ lineHeight: 1 }}>
                {item.count > 0 ? item.count : ""}
              </Text>
              <Box style={{ width: "100%", flex: 1, display: "flex", alignItems: "flex-end" }}>
                <div className="bn-bar" style={barStyle} />
              </Box>
              <Text size="xs" c="dimmed" className="bn-tabular" style={{ lineHeight: 1 }}>
                {item.label}
              </Text>
            </Box>
          );
        })}
      </Group>
    </Box>
  );
}
