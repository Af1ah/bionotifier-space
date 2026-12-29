"use client";

import { readOccupancy, useSpaceState } from "@/lib/data/space";

import Link from "next/link";
import {
  ActionIcon,
  Box,
  Button,
  Group,
  Menu,
  Progress,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { approveBooking, liveAction, rejectBooking, reportAction, revokeMembership, syncPendingDevices } from "@/lib/data/actions";
import { notifications } from "@mantine/notifications";
import { demoMode } from "@/lib/data/mode";
import { IconDots } from "@tabler/icons-react";
import {
  computePeakHours,
  isSnapshotFresh,
  queueSimulatedCommand,
  useNowMs,
} from "@/lib/demo/store";
import { LiveOccupancyPill } from "@/components/LiveOccupancyPill";
import { PeakHoursChart } from "@/components/PeakHoursChart";
import { StateText } from "@/components/StateText";

export default function OwnerCommandCenterPage() {
  const state = useSpaceState();
  const nowMs = useNowMs();
  const occ = readOccupancy(state);
  const peakHours = computePeakHours(state);

  const pendingBookings = state.bookings.filter((b) => b.status === "pending");
  const expiringMembers = state.memberships.filter((m) => m.status === "expiring_soon");
  const expiredUnblocked = state.memberships.filter(
    (m) =>
      m.status === "expired" &&
      !m.deviceBlocked &&
      (nowMs === null || new Date(m.validUntil).getTime() < nowMs)
  );
  const primaryDevice = state.devices[0];
  const periodFresh =
    nowMs !== null ? isSnapshotFresh(primaryDevice?.lastPeriodSnapshotAt, nowMs) : true;

  const readPct = Math.round(
    (state.metrics.readsUsedLastMin / state.metrics.readsLimitPerMin) * 100
  );
  const writePct = Math.round(
    (state.metrics.writesUsedLastMin / state.metrics.writesLimitPerMin) * 100
  );


  return (
    <Stack gap="xl">
      <Group justify="space-between" align="center" wrap="wrap">
        <Title order={2}>Command</Title>
        <LiveOccupancyPill
          inside={occ.inside}
          capacity={occ.capacity}
          label={occ.label}
        />
      </Group>

      {!demoMode && <Stack gap="xs">
        <Group justify="space-between">
          <Title order={4}>Device enrollment</Title>
          <Button size="xs" variant="default" onClick={syncPendingDevices}>Sync pending devices</Button>
        </Group>
        {state.bookings.filter((item) => item.status === "approved" && item.passType === "biometric"
          && item.deviceSyncStatus !== "synced").map((item) => (
          <Group key={item.id} justify="space-between" className="bn-mobile-row">
            <Stack gap={2}>
              <Text size="sm" fw={500}>{item.userName}</Text>
              <StateText value={item.deviceSyncStatus}
                label={!item.biophotoPath ? "In-person enrollment" : undefined} />
            </Stack>
            {item.biophotoPath && <Button size="xs" variant="subtle"
              onClick={() => reportAction(() => liveAction(`/api/approvals/${item.id}`, { action: "sync" }))}>
              Check enrollment
            </Button>}
          </Group>
        ))}
      </Stack>}

      {/* Peak Hours + Gateway Budget */}
      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="xl">
        <Stack gap="xs">
          <Group justify="space-between">
            <Text fw={600} size="sm">
              Peak hours
            </Text>
            <Text size="xs" c="dimmed" className="bn-tabular">
              {state.accessLogs.filter((l) => l.direction === "IN").length} entries in the last 24 hours
            </Text>
          </Group>
          <PeakHoursChart data={peakHours} />
        </Stack>

        {demoMode && <Stack gap="xs">
          <Group justify="space-between">
            <Text fw={600} size="sm">
              Gateway budget
            </Text>
            <StateText value="healthy" />
          </Group>

          <Box>
            <Group justify="space-between" mb={4}>
              <Text size="xs" c="dimmed">
                Reads / min
              </Text>
              <Text size="xs" fw={500} className="bn-tabular">
                {state.metrics.readsUsedLastMin} / {state.metrics.readsLimitPerMin}
              </Text>
            </Group>
            <Progress value={readPct} size="sm" color="dark" />
          </Box>

          <Box>
            <Group justify="space-between" mb={4}>
              <Text size="xs" c="dimmed">
                Writes / min
              </Text>
              <Text size="xs" fw={500} className="bn-tabular">
                {state.metrics.writesUsedLastMin} / {state.metrics.writesLimitPerMin}
              </Text>
            </Group>
            <Progress value={writePct} size="sm" color={writePct > 75 ? "red" : "dark"} />
          </Box>

          <Group justify="space-between" pt={4}>
            <Text size="xs" c="dimmed" className="bn-tabular">
              Cache hits: {state.metrics.localCacheHits}
            </Text>
            <Text size="xs" c="dimmed" className="bn-tabular">
              Replays: {state.metrics.idempotentReplays}
            </Text>
            <Text size="xs" c="dimmed" className="bn-tabular">
              Webhooks: {state.metrics.webhookBatchesReceived}
            </Text>
          </Group>
        </Stack>}
      </SimpleGrid>

      {/* Pending Approvals — Borderless table */}
      <Stack gap="xs">
        <Group justify="space-between">
          <Title order={4}>Pending approvals</Title>
          <Text size="xs" c="dimmed" className="bn-tabular">
            {pendingBookings.length}
          </Text>
        </Group>

        <Box className="bn-table-box">
          {pendingBookings.length === 0 ? (
            <Text size="sm" c="dimmed" py="sm">
              No pending requests.
            </Text>
          ) : (
            <>
              <div className="bn-desktop-table">
                <table className="bn-table">
                  <thead>
                    <tr>
                      <th>Member</th>
                      <th>Phone</th>
                      <th>Credential</th>
                      <th>Status</th>
                      <th aria-label="Actions" />
                    </tr>
                  </thead>
                  <tbody>
                    {pendingBookings.map((b) => (
                      <tr key={b.id}>
                        <td>
                          <Text size="sm" fw={500}>
                            {b.userName}
                          </Text>
                        </td>
                        <td>
                          <Text size="xs" ff="monospace" c="dimmed">
                            {b.userPhone}
                          </Text>
                        </td>
                        <td>
                          {b.passType === "biometric" ? (
                            <Text size="sm">Biometric</Text>
                          ) : (
                            <StateText value="planned" label="QR (pending)" />
                          )}
                        </td>
                        <td>
                          <StateText value={b.status} />
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <Group gap={4} justify="flex-end" wrap="nowrap">
                            <Button size="xs" onClick={() => approveBooking(b.id)}>
                              Approve
                            </Button>
                            <Menu position="bottom-end" withinPortal>
                              <Menu.Target>
                                <ActionIcon variant="subtle" aria-label={`Actions for ${b.userName}`}>
                                  <IconDots size={16} />
                                </ActionIcon>
                              </Menu.Target>
                              <Menu.Dropdown>
                                <Menu.Item
                                  color="red"
                                  onClick={() => rejectBooking(b.id)}
                                >
                                  Reject
                                </Menu.Item>
                              </Menu.Dropdown>
                            </Menu>
                          </Group>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="bn-mobile-list">
                {pendingBookings.map((b) => (
                  <div key={b.id} className="bn-mobile-row">
                    <Stack gap={2}>
                      <Text size="sm" fw={500}>
                        {b.userName}
                      </Text>
                      <Text size="xs" c="dimmed">
                        {b.userPhone} · {b.passType === "biometric" ? "Biometric" : "QR (pending)"}
                      </Text>
                      <StateText value={b.status} />
                    </Stack>
                    <Button size="xs" onClick={() => approveBooking(b.id)}>
                      Approve
                    </Button>
                  </div>
                ))}
              </div>
            </>
          )}
        </Box>
      </Stack>

      {/* Expiry Enforcement & Renewals Due */}
      <Stack gap="xs">
        <Group justify="space-between" wrap="wrap">
          <Group gap="sm">
            <Title order={4}>Expiry &amp; renewals</Title>
            {demoMode && <StateText
              value={periodFresh ? "ready" : "stale"}
              label={periodFresh ? "ADMS periods fresh" : "ADMS periods stale"}
            />}
          </Group>
          <Group gap="xs">
            {demoMode && <Button
              size="xs"
              variant="default"
              onClick={() => {
                queueSimulatedCommand({
                  deviceId: primaryDevice.id,
                  operation: "query_access_periods",
                  reason: "Refresh daily period snapshot for ADMS block_user",
                });
                notifications.show({
                  title: "Queued query_access_periods",
                  message: "Polling stops when acknowledged.",
                  color: "dark",
                });
              }}
            >
              Read periods
            </Button>}
            <Button size="xs" variant="default" onClick={syncPendingDevices}>
              {demoMode ? "Sweep expired" : "Sync pending devices"}
            </Button>
          </Group>
        </Group>

        <Box className="bn-table-box">
          <div className="bn-desktop-table">
            <table className="bn-table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>PIN</th>
                  <th>Valid until</th>
                  <th>Status</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {[...expiredUnblocked, ...expiringMembers].map((m) => {
                  const daysLeft =
                    nowMs === null
                      ? 0
                      : Math.ceil((new Date(m.validUntil).getTime() - nowMs) / (24 * 60 * 60 * 1000));
                  const isExpired = m.status === "expired" || daysLeft < 0;
                  const msg = encodeURIComponent(
                    `Hi ${m.userName}, your ${state.venueName} membership expires in ${Math.max(0, daysLeft)} day(s).`
                  );

                  return (
                    <tr key={m.id}>
                      <td>
                        <Text size="sm" fw={500}>
                          {m.userName}
                        </Text>
                      </td>
                      <td>
                        <Text size="xs" ff="monospace" c="dimmed">
                          {m.bionotifierUid}
                        </Text>
                      </td>
                      <td className="bn-tabular">
                        <Text size="sm" c="dimmed">
                          {isExpired ? "Expired" : `${Math.max(0, daysLeft)}d left`}
                        </Text>
                      </td>
                      <td>
                        <StateText value={m.status} />
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <Menu position="bottom-end" withinPortal>
                          <Menu.Target>
                            <ActionIcon variant="subtle" aria-label={`Actions for ${m.userName}`}>
                              <IconDots size={16} />
                            </ActionIcon>
                          </Menu.Target>
                          <Menu.Dropdown>
                            {isExpired ? (
                              <Menu.Item
                                color="red"
                                onClick={() => revokeMembership(m.id)}
                              >
                                Block on eSSL
                              </Menu.Item>
                            ) : (
                              <Menu.Item
                                component="a"
                                href={`https://wa.me/${m.userPhone.replace(/\D/g, "")}?text=${msg}`}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                Send WhatsApp reminder
                              </Menu.Item>
                            )}
                          </Menu.Dropdown>
                        </Menu>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="bn-mobile-list">
            {[...expiredUnblocked, ...expiringMembers].map((m) => (
              <div key={m.id} className="bn-mobile-row">
                <Stack gap={2}>
                  <Text size="sm" fw={500}>
                    {m.userName}
                  </Text>
                  <Text size="xs" ff="monospace" c="dimmed">
                    PIN {m.bionotifierUid}
                  </Text>
                  <StateText value={m.status} />
                </Stack>
                <Menu position="bottom-end" withinPortal>
                  <Menu.Target>
                    <ActionIcon variant="subtle" aria-label={`Actions for ${m.userName}`}>
                      <IconDots size={16} />
                    </ActionIcon>
                  </Menu.Target>
                  <Menu.Dropdown>
                    <Menu.Item
                      color={m.status === "expired" ? "red" : undefined}
                      onClick={() => revokeMembership(m.id)}
                    >
                      Block on eSSL
                    </Menu.Item>
                  </Menu.Dropdown>
                </Menu>
              </div>
            ))}
          </div>
        </Box>
      </Stack>

      {/* Recent ADMS Command Queue */}
      <Stack gap="xs">
        <Group justify="space-between">
          <Title order={4}>Command queue</Title>
          <Button component={Link} href="/owner/devices" size="xs" variant="subtle">
            View devices
          </Button>
        </Group>

        <Box className="bn-table-box">
          <div className="bn-desktop-table">
            <table className="bn-table">
              <thead>
                <tr>
                  <th>Operation</th>
                  <th>PIN</th>
                  <th>Idempotency key</th>
                  <th>Polls</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {state.commands.slice(0, 6).map((cmd) => (
                  <tr key={cmd.id}>
                    <td>
                      <Text size="xs" ff="monospace" fw={500}>
                        {cmd.operation}
                      </Text>
                    </td>
                    <td>
                      <Text size="xs" ff="monospace" c="dimmed">
                        {cmd.targetPin ?? "—"}
                      </Text>
                    </td>
                    <td>
                      <Text size="xs" ff="monospace" c="dimmed">
                        {cmd.idempotencyKey}
                      </Text>
                    </td>
                    <td className="bn-tabular">
                      <Text size="xs" c="dimmed">
                        {cmd.pollAttempts}
                      </Text>
                    </td>
                    <td>
                      <StateText value={cmd.state} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bn-mobile-list">
            {state.commands.slice(0, 6).map((cmd) => (
              <div key={cmd.id} className="bn-mobile-row">
                <Stack gap={2}>
                  <Text size="xs" ff="monospace" fw={500}>
                    {cmd.operation}
                    {cmd.targetPin ? ` · ${cmd.targetPin}` : ""}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {cmd.reason}
                  </Text>
                </Stack>
                <StateText value={cmd.state} />
              </div>
            ))}
          </div>
        </Box>
      </Stack>
    </Stack>
  );
}
