"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ActionIcon, Button, Divider, Group, Paper, Stack, Text, Tooltip } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import {
  IconBolt,
  IconRefresh,
  IconArrowsExchange,
  IconUserPlus,
  IconX,
  IconLogin2,
  IconLogout2,
} from "@tabler/icons-react";
import { resetDemoState, simulateWebhookPunch } from "@/lib/demo/store";

const DEMO_ENABLED = process.env.NEXT_PUBLIC_DEMO_MODE !== "false";

export function DemoBar() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  if (!DEMO_ENABLED) return null;

  const isOwner = pathname.startsWith("/owner");
  const isClient = pathname.startsWith("/app");

  const handlePunch = (direction: "IN" | "OUT") => {
    if (!simulateWebhookPunch(direction)) {
      notifications.show({
        message: direction === "IN" ? "No eligible demo member is outside." : "No demo member is inside.",
      });
      return;
    }
    notifications.show({
      title: `Simulated punch ${direction}`,
      message: "Demo occupancy updated.",
      color: direction === "IN" ? "teal" : "blue",
    });
  };

  const handleReset = () => {
    resetDemoState();
    notifications.show({
      title: "Demo state reset",
      message: "Restored IronCore Gym seed data (12 members, 2 pending, 3 renewals due).",
      color: "gray",
    });
  };

  return (
    <div
      style={{
        position: "fixed",
        right: 16,
        bottom: 76,
        zIndex: 200,
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-end",
        gap: 8,
      }}
    >
      {open && (
        <Paper
          className="bn-popover-bottom-right"
          shadow="md"
          p="sm"
          radius="md"
          withBorder
          style={{ width: 256 }}
        >
          <Stack gap="xs">
            <Group justify="space-between">
              <Text size="xs" fw={700} tt="uppercase" c="dimmed">
                Demo Controls
              </Text>
              <ActionIcon
                size="sm"
                variant="subtle"
                onClick={() => setOpen(false)}
                aria-label="Close demo controls"
              >
                <IconX size={14} />
              </ActionIcon>
            </Group>

            <Stack gap={6}>
              <Text size="xs" c="dimmed">
                Switch View
              </Text>
              <Group gap={6} grow>
                <Button
                  component={Link}
                  href="/owner"
                  size="xs"
                  variant={isOwner ? "filled" : "light"}
                >
                  Owner
                </Button>
                <Button
                  component={Link}
                  href="/app"
                  size="xs"
                  variant={isClient ? "filled" : "light"}
                >
                  Client
                </Button>
                <Button
                  component={Link}
                  href="/book"
                  size="xs"
                  variant={!isOwner && !isClient ? "filled" : "light"}
                  leftSection={<IconUserPlus size={12} />}
                >
                  Book
                </Button>
              </Group>
            </Stack>

            <Divider />

            <Stack gap={6}>
              <Text size="xs" c="dimmed">
                Simulate BioNotifier Webhook
              </Text>
              <Group gap={6} grow>
                <Button
                  size="xs"
                  color="teal"
                  variant="light"
                  leftSection={<IconLogin2 size={14} />}
                  onClick={() => handlePunch("IN")}
                >
                  Punch IN
                </Button>
                <Button
                  size="xs"
                  color="gray"
                  variant="light"
                  leftSection={<IconLogout2 size={14} />}
                  onClick={() => handlePunch("OUT")}
                >
                  Punch OUT
                </Button>
              </Group>
            </Stack>

            <Divider />

            <Button
              size="xs"
              variant="subtle"
              color="red"
              leftSection={<IconRefresh size={14} />}
              onClick={handleReset}
            >
              Reset Demo Data
            </Button>
          </Stack>
        </Paper>
      )}

      <Tooltip label="Demo Mode controls" position="left" disabled={open}>
        <Button
          size="sm"
          radius="xl"
          leftSection={open ? <IconArrowsExchange size={16} /> : <IconBolt size={16} />}
          onClick={() => setOpen((v) => !v)}
          style={{
            boxShadow: "0 4px 16px rgba(0,0,0,0.16)",
          }}
        >
          {open ? "Close Demo" : "Demo Bar"}
        </Button>
      </Tooltip>
    </div>
  );
}
