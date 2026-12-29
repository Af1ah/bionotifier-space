"use client";

import { isSnapshotFresh, useNowMs, useSpaceState } from "@/lib/data/space";
import { addDevice, runDeviceCommand, testDeviceWebhook, useDeviceList } from "@/lib/data/browser-devices";
import { useState } from "react";
import {
  ActionIcon,
  Anchor,
  Box,
  Button,
  Group,
  Menu,
  Modal,
  PasswordInput,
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
import type { DeviceConnection, DeviceRecord } from "@/lib/types";
import { MatrixValidityModal } from "./MatrixValidityModal";

function DeviceActions({ device, onSetExpiry }: { device: DeviceRecord; onSetExpiry: () => void }) {
  return (
    <Menu position="bottom-end" withinPortal>
      <Menu.Target>
        <ActionIcon variant="subtle" aria-label={`Actions for ${device.name}`}>
          <IconDots size={16} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item onClick={() => runDeviceCommand(device.id, "check", "Check connection")}>
          Check connection
        </Menu.Item>
        <Menu.Item onClick={() => runDeviceCommand(device.id, "query_users", "Query users")}>
          Query users
        </Menu.Item>
        {device.vendor === "adms" && (
          <Menu.Item onClick={() => runDeviceCommand(device.id, "query_access_periods", "Query access periods")}>
            Query access periods
          </Menu.Item>
        )}
        {device.vendor === "matrix" && <Menu.Item onClick={onSetExpiry}>Set user expiry</Menu.Item>}
        <Menu.Item onClick={() => runDeviceCommand(device.id, "sync_time", "Sync time")}>Sync time</Menu.Item>
        <Menu.Item onClick={() => runDeviceCommand(device.id, "unlock_door", "Unlock door")}>Unlock door</Menu.Item>
        <Menu.Item onClick={() => runDeviceCommand(device.id, "clear_alarm", "Clear alarm")}>Clear alarm</Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}

function vendorName(vendor: DeviceRecord["vendor"]) {
  return vendor === "matrix" ? "Matrix COSEC" : "eSSL / ZKTeco (ADMS)";
}

export default function OwnerDevicesPage() {
  const state = useSpaceState();
  const nowMs = useNowMs();
  const { devices, refresh, loading, error } = useDeviceList(state.devices);
  const [addOpened, { open: openAdd, close: hideAdd }] = useDisclosure(false);
  const [adding, setAdding] = useState(false);
  const [connection, setConnection] = useState<DeviceConnection>();
  const [expiryDevice, setExpiryDevice] = useState<DeviceRecord>();

  const [name, setName] = useState("");
  const [serial, setSerial] = useState("");
  const [location, setLocation] = useState("");
  const [vendor, setVendor] = useState<"adms" | "matrix">("adms");

  function closeAdd() {
    setConnection(undefined);
    hideAdd();
  }

  const handleAddDevice = async () => {
    if (adding) return;
    if (!name.trim() || !serial.trim() || !location.trim()) {
      notifications.show({
        title: "Missing fields",
        message: `Enter name, ${vendor === "matrix" ? "LAN MAC address" : "serial"}, and location.`,
        color: "red",
      });
      return;
    }
    if (vendor === "matrix" && !/^(?:[:-]*[0-9a-f]){12}[:-]*$/i.test(serial.trim())) {
      notifications.show({ message: "Enter the Matrix terminal’s 12-digit LAN MAC address.", color: "red" });
      return;
    }
    setAdding(true);
    try {
      const result = await addDevice({ name, serial, location, vendor });
      notifications.show({ message: result.message });
      refresh?.();
      setName("");
      setSerial("");
      setLocation("");
      if (result.connection) setConnection(result.connection);
      else closeAdd();
    } catch (error) {
      notifications.show({ message: error instanceof Error ? error.message : "Device registration unavailable.", color: "red" });
    } finally {
      setAdding(false);
    }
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
                <th>Serial / MAC</th>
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
                      <Text size="xs" c="dimmed">{vendorName(d.vendor)}</Text>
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
                      {d.vendor === "adms" && d.lastPeriodSnapshotAt && (
                        <StateText value={fresh ? "ready" : "stale"} label={fresh ? "Fresh (<5m)" : "Stale (>5m)"} />
                      )}
                    </td>
                    <td>
                      <StateText value={d.syncState} />
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <DeviceActions device={d} onSetExpiry={() => setExpiryDevice(d)} />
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
                <Text size="xs" c="dimmed">{vendorName(d.vendor)}</Text>
                <Text size="xs" ff="monospace" c="dimmed">
                  {d.serial} · {d.location}
                </Text>
                <StateText value={d.syncState} />
              </Stack>
              <DeviceActions device={d} onSetExpiry={() => setExpiryDevice(d)} />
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
      <Modal opened={addOpened} onClose={closeAdd} title={connection ? "Connect your Matrix terminal" : "Add device"}
        centered closeOnClickOutside={!adding && !connection} closeOnEscape={!adding && !connection} withCloseButton={!adding && !connection}>
        {connection ? (
          <Stack gap="sm">
            <Text size="sm">Save these credentials securely and enter them in the terminal’s third-party server settings.</Text>
            <TextInput label="Terminal username" value={connection.username} readOnly />
            <PasswordInput label="Terminal password" value={connection.password} readOnly />
            <Group justify="space-between">
              <Anchor href="https://bionotifier.in/docs/matrix/setup" target="_blank" rel="noreferrer" size="sm">Matrix setup guide</Anchor>
              <Button onClick={closeAdd}>Done</Button>
            </Group>
          </Stack>
        ) : (
          <Stack component="form" gap="sm" onSubmit={(event) => { event.preventDefault(); void handleAddDevice(); }}>
            <Select
              label="Vendor"
              value={vendor}
              allowDeselect={false}
              onChange={(value) => { if (value === "adms" || value === "matrix") setVendor(value); }}
              data={[
                { value: "adms", label: "ADMS (eSSL / ZKTeco)" },
                { value: "matrix", label: "Matrix COSEC" },
              ]}
              disabled={adding}
            />
            <TextInput
              label="Name"
              placeholder="Main Flap Barrier"
              value={name}
              onChange={(e) => setName(e.currentTarget.value)}
              readOnly={adding}
              required
            />
            <TextInput
              label={vendor === "matrix" ? "LAN MAC address" : "Serial"}
              placeholder={vendor === "matrix" ? "00:11:22:33:44:55" : "AEXY182960104"}
              value={serial}
              onChange={(e) => setSerial(e.currentTarget.value)}
              readOnly={adding}
              required
            />
            <TextInput
              label="Location"
              placeholder="Ground Lobby"
              value={location}
              onChange={(e) => setLocation(e.currentTarget.value)}
              readOnly={adding}
              required
            />
            <Group justify="flex-end" mt="xs">
              <Button variant="default" disabled={adding} onClick={closeAdd}>
                Cancel
              </Button>
              <Button type="submit" loading={adding}>Add device</Button>
            </Group>
          </Stack>
        )}
      </Modal>
      {expiryDevice && <MatrixValidityModal device={expiryDevice} onClose={() => setExpiryDevice(undefined)} />}
    </Stack>
  );
}
