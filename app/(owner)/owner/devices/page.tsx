"use client";

import { isSnapshotFresh, useNowMs, useSpaceState } from "@/lib/data/space";
import { addDevice, runDeviceCommand, testDeviceWebhook, useDeviceList } from "@/lib/data/browser-devices";
import { useState } from "react";
import {
  ActionIcon,
  Box,
  Button,
  Group,
  Menu,
  Modal,
  Select,
  Stack,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { notifications } from "@mantine/notifications";
import { IconDots, IconPlus, IconWebhook } from "@tabler/icons-react";
import { StateText } from "@/components/StateText";

export default function OwnerDevicesPage() {
  const state = useSpaceState();
  const nowMs = useNowMs();
  const { devices, refresh, loading, error } = useDeviceList(state.devices);
  const [addOpened, { open: openAdd, close: closeAdd }] = useDisclosure(false);

  const [name, setName] = useState("");
  const [serial, setSerial] = useState("");
  const [location, setLocation] = useState("");
  const [vendor, setVendor] = useState<"adms" | "matrix">("adms");

  const handleAddDevice = async () => {
    if (!name.trim() || !serial.trim() || !location.trim()) {
      notifications.show({
        title: "Missing fields",
        message: "Enter name, serial, and location.",
        color: "red",
      });
      return;
    }
    if (!await addDevice({ name, serial, location, vendor })) return;
    refresh?.();
    setName("");
    setSerial("");
    setLocation("");
    closeAdd();

  };

  return (
    <Stack gap="xl">
      <Group justify="space-between" align="center">
        <Title order={2}>Devices</Title>
        <Group gap="xs">
          <Button
            size="sm"
            variant="default"
            leftSection={<IconWebhook size={15} />}
            onClick={testDeviceWebhook}
          >
            Test webhook
          </Button>
          {refresh && <Button size="sm" variant="default" onClick={refresh}>Refresh</Button>}
          <Button size="sm" leftSection={<IconPlus size={15} />} onClick={openAdd}>
            Add device
          </Button>
        </Group>
      </Group>

      {loading && <Text size="sm" c="dimmed" role="status">Loading devices…</Text>}
      {error && <Text size="sm" c="dimmed">Device list unavailable. Use Refresh to try again.</Text>}
      {!loading && !error && !devices.length && <Text size="sm" c="dimmed">No devices registered.</Text>}

      {/* Borderless Devices Table (desktop) & Stacked List (mobile) */}
      <Box className="bn-table-box">
        <div className="bn-desktop-table">
          <table className="bn-table">
            <thead>
              <tr>
                <th>Device</th>
                <th>Serial</th>
                <th>Location</th>
                <th>ADMS periods</th>
                <th>Status</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {devices.map((d) => {
                const fresh =
                  nowMs !== null ? isSnapshotFresh(d.lastPeriodSnapshotAt, nowMs) : false;
                return (
                  <tr key={d.id}>
                    <td>
                      <Text size="sm" fw={500}>
                        {d.name}
                      </Text>
                    </td>
                    <td>
                      <Text size="xs" ff="monospace" c="dimmed">
                        {d.serial}
                      </Text>
                    </td>
                    <td>
                      <Text size="sm" c="dimmed">
                        {d.location}
                      </Text>
                    </td>
                    <td>
                      <StateText
                        value={fresh ? "ready" : "stale"}
                        label={fresh ? "Fresh (<5m)" : "Stale (>5m)"}
                      />
                    </td>
                    <td>
                      <StateText value={d.syncState} />
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <Menu position="bottom-end" withinPortal>
                        <Menu.Target>
                          <ActionIcon variant="subtle" aria-label={`Actions for ${d.name}`}>
                            <IconDots size={16} />
                          </ActionIcon>
                        </Menu.Target>
                        <Menu.Dropdown>
                          <Menu.Item onClick={() => runDeviceCommand(d.id, "check", "Check connection")}>
                            Read device
                          </Menu.Item>
                          <Menu.Item onClick={() => runDeviceCommand(d.id, "query_users", "Query users")}>
                            Query users
                          </Menu.Item>
                          <Menu.Item
                            onClick={() =>
                              runDeviceCommand(d.id, "query_access_periods", "Query access periods")
                            }
                          >
                            Query access periods
                          </Menu.Item>
                          <Menu.Item onClick={() => runDeviceCommand(d.id, "sync_time", "Sync time")}>
                            Sync time
                          </Menu.Item>
                          <Menu.Item onClick={() => runDeviceCommand(d.id, "unlock_door", "Unlock door")}>
                            Unlock door
                          </Menu.Item>
                          <Menu.Item onClick={() => runDeviceCommand(d.id, "clear_alarm", "Clear alarm")}>
                            Clear alarm
                          </Menu.Item>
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
          {devices.map((d) => (
            <div key={d.id} className="bn-mobile-row">
              <Stack gap={2}>
                <Text size="sm" fw={500}>
                  {d.name}
                </Text>
                <Text size="xs" ff="monospace" c="dimmed">
                  {d.serial} · {d.location}
                </Text>
                <StateText value={d.syncState} />
              </Stack>
              <Menu position="bottom-end" withinPortal>
                <Menu.Target>
                  <ActionIcon variant="subtle" aria-label={`Actions for ${d.name}`}>
                    <IconDots size={16} />
                  </ActionIcon>
                </Menu.Target>
                <Menu.Dropdown>
                  <Menu.Item onClick={() => runDeviceCommand(d.id, "check", "Check connection")}>
                    Read device
                  </Menu.Item>
                  <Menu.Item onClick={() => runDeviceCommand(d.id, "query_access_periods", "Query periods")}>
                    Query access periods
                  </Menu.Item>
                  <Menu.Item onClick={() => runDeviceCommand(d.id, "unlock_door", "Unlock door")}>
                    Unlock door
                  </Menu.Item>
                </Menu.Dropdown>
              </Menu>
            </div>
          ))}
        </div>
      </Box>

      {/* Webhook Batch History */}
      <Stack gap="xs">
        <Title order={4}>Webhook batches</Title>
        <Box className="bn-table-box">
          <div className="bn-desktop-table">
            <table className="bn-table">
              <thead>
                <tr>
                  <th>Batch ID</th>
                  <th>Event</th>
                  <th>Punches</th>
                  <th>Signature</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {state.webhookBatches.slice(0, 8).map((b) => (
                  <tr key={b.batchId}>
                    <td>
                      <Text size="xs" ff="monospace" c="dimmed">
                        {b.batchId.slice(0, 18)}…
                      </Text>
                    </td>
                    <td>
                      <Text size="xs" ff="monospace">
                        {b.event}
                      </Text>
                    </td>
                    <td className="bn-tabular">{b.punchCount}</td>
                    <td>
                      <StateText
                        value={b.signatureValid ? "ready" : "failed"}
                        label={b.signatureValid ? "Valid HMAC" : "Invalid"}
                      />
                    </td>
                    <td>
                      <StateText
                        value={b.accepted ? "sent" : "failed"}
                        label={b.accepted ? "Accepted" : "Failed"}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bn-mobile-list">
            {state.webhookBatches.slice(0, 8).map((b) => (
              <div key={b.batchId} className="bn-mobile-row">
                <Stack gap={2}>
                  <Text size="xs" ff="monospace">
                    {b.event} · {b.punchCount} punch(es)
                  </Text>
                  <Text size="xs" ff="monospace" c="dimmed">
                    {b.batchId.slice(0, 20)}…
                  </Text>
                </Stack>
                <StateText
                  value={b.accepted ? "sent" : "failed"}
                  label={b.accepted ? "Accepted" : "Failed"}
                />
              </div>
            ))}
          </div>
        </Box>
      </Stack>

      {/* Centered Add Device Modal */}
      <Modal opened={addOpened} onClose={closeAdd} title="Add device" centered>
        <Stack gap="sm">
          <TextInput
            label="Name"
            placeholder="Main Flap Barrier"
            value={name}
            onChange={(e) => setName(e.currentTarget.value)}
            required
          />
          <TextInput
            label="Serial"
            placeholder="AEXY182960104"
            value={serial}
            onChange={(e) => setSerial(e.currentTarget.value)}
            required
          />
          <TextInput
            label="Location"
            placeholder="Ground Lobby"
            value={location}
            onChange={(e) => setLocation(e.currentTarget.value)}
            required
          />
          <Select
            label="Vendor"
            value={vendor}
            onChange={(v) => setVendor((v as "adms" | "matrix") ?? "adms")}
            data={[
              { value: "adms", label: "ADMS (eSSL / ZKTeco)" },
              { value: "matrix", label: "Matrix COSEC" },
            ]}
          />
          <Group justify="flex-end" mt="xs">
            <Button variant="default" onClick={closeAdd}>
              Cancel
            </Button>
            <Button onClick={handleAddDevice}>Add device</Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}
