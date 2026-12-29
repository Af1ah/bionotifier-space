"use client";

import { useState } from "react";
import { Button, Group, Modal, Stack, Text, TextInput } from "@mantine/core";
import { StateText } from "@/components/StateText";
import { readDeviceCommandState, setMatrixValidity } from "@/lib/data/browser-devices";
import { TERMINAL_COMMAND_STATES, type CommandState, type DeviceRecord } from "@/lib/types";

export function MatrixValidityModal({ device, onClose }: { device: DeviceRecord; onClose: () => void }) {
  const [userId, setUserId] = useState("");
  const [date, setDate] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [command, setCommand] = useState<{ id: string; state: CommandState }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const terminal = command && TERMINAL_COMMAND_STATES.has(command.state);

  async function submit() {
    if (busy || command) return;
    setError("");
    setBusy(true);
    const key = idempotencyKey || crypto.randomUUID();
    setIdempotencyKey(key);
    try {
      setCommand(await setMatrixValidity(device.id, userId, date, key));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not queue device validity.");
    } finally {
      setBusy(false);
    }
  }

  async function checkResult() {
    if (busy || !command || terminal) return;
    setError("");
    setBusy(true);
    try {
      const state = await readDeviceCommandState(device.id, command.id);
      setCommand({ id: command.id, state });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not check the command status.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal opened onClose={onClose} title="Set user expiry" centered
      closeOnClickOutside={!busy} closeOnEscape={!busy} withCloseButton={!busy}>
      <Stack component="form" gap="sm" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
        <Text size="sm" c="dimmed">{device.name} · Matrix COSEC</Text>
        <TextInput label="Terminal user ID" description="Use the ID of an enrolled Matrix user."
          value={userId} maxLength={64} required readOnly={busy || !!command}
          onChange={(event) => { setUserId(event.currentTarget.value); setIdempotencyKey(""); }} />
        <TextInput label="Expiry date" description="Calendar date in the terminal’s local time."
          type="date" value={date} min="2000-01-01" max="2037-12-31" required readOnly={busy || !!command}
          onChange={(event) => { setDate(event.currentTarget.value); setIdempotencyKey(""); }} />
        {command && (
          <Stack gap={4} role="status">
            <StateText value={command.state} />
            <Text size="sm" c="dimmed">
              {command.state === "acknowledged" ? "The terminal reported success. Verify the cutoff on the device."
                : terminal ? "Check the terminal and BioNotifier command history before retrying."
                  : "Check the result after the terminal has picked up the command."}
            </Text>
          </Stack>
        )}
        {error && <Text size="sm" c="red" role="alert">{error}</Text>}
        <Group justify="flex-end">
          <Button variant="default" disabled={busy} onClick={onClose}>{command ? "Done" : "Cancel"}</Button>
          {!command && (
            <Button type="submit" loading={busy} disabled={!userId.trim() || !date}>Set expiry</Button>
          )}
          {command && !terminal && <Button loading={busy} onClick={checkResult}>Check result</Button>}
        </Group>
      </Stack>
    </Modal>
  );
}
