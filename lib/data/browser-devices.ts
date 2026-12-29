"use client";

import { useEffect, useState } from "react";
import { notifications } from "@mantine/notifications";
import { loadDemoState, queueSimulatedCommand, registerDemoDevice, simulateWebhookTest } from "@/lib/demo/store";
import type { AdmsOperation, CommandState, DeviceConnection, DeviceRecord } from "@/lib/types";
import { liveAction, reportAction } from "./actions";
import { demoMode } from "./mode";

export function defaultTerminalTimeZone() {
  return process.env.NEXT_PUBLIC_VENUE_TIME_ZONE?.trim()
    || (demoMode ? "Asia/Kolkata" : Intl.DateTimeFormat().resolvedOptions().timeZone);
}

export function useDeviceList(localDevices: DeviceRecord[]) {
  const [remote, setRemote] = useState<{ devices: DeviceRecord[]; error: boolean; loaded: boolean }>({
    devices: [], error: false, loaded: false,
  });
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (demoMode) return;
    const controller = new AbortController();
    fetch("/api/devices", { signal: controller.signal })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error);
        if (!controller.signal.aborted) setRemote({ devices: result.data, error: false, loaded: true });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setRemote((value) => ({ ...value, error: true, loaded: true }));
        notifications.show({ message: error.message, color: "red" });
      });
    return () => controller.abort();
  }, [revision]);

  return {
    devices: demoMode ? localDevices : remote.devices,
    error: !demoMode && remote.error,
    loading: !demoMode && !remote.loaded,
    refresh: demoMode ? undefined : () => setRevision((value) => value + 1),
  };
}

export async function addDevice(input: {
  name: string; serial: string; location: string; vendor: DeviceRecord["vendor"];
}): Promise<{ message: string; connection?: DeviceConnection }> {
  if (!demoMode) return liveAction("/api/devices", { action: "register", ...input });
  registerDemoDevice(input);
  return {
    message: "Demo device registered. Initial check queued.",
    ...(input.vendor === "matrix" ? {
      connection: { username: input.serial.replace(/[:-]/g, "").toUpperCase(), password: "demo-terminal-password" },
    } : {}),
  };
}

export function runDeviceCommand(deviceId: string, operation: AdmsOperation, label: string) {
  return reportAction(async () => {
    if (!demoMode) {
      await liveAction("/api/devices/commands", { deviceId, operation, idempotencyKey: crypto.randomUUID() });
      return { message: "Command queued. Check its result in BioNotifier." };
    }
    queueSimulatedCommand({ deviceId, operation, reason: `Manual operator action: ${label}` });
    return { message: `Queued ${label.toLowerCase()}.` };
  });
}

export async function setMatrixValidity(
  deviceId: string, userId: string, expiresOn: string, idempotencyKey: string,
): Promise<{ id: string; state: CommandState }> {
  const parameters = { user_id: userId.trim(), expires_on: expiresOn };
  const operation = "set_user_validity";
  if (!demoMode) return liveAction("/api/devices/commands", { deviceId, operation, parameters, idempotencyKey });
  return queueSimulatedCommand({ deviceId, operation, parameters, idempotencyKey, reason: "Set Matrix user validity" }).command;
}

export async function readDeviceCommandState(deviceId: string, commandId: string): Promise<CommandState> {
  if (demoMode) {
    const command = loadDemoState().commands.find(({ id }) => id === commandId);
    if (!command) throw new Error("Command history entry unavailable.");
    return command.state;
  }
  const params = new URLSearchParams({ deviceId, commandId });
  const response = await fetch(`/api/devices/commands?${params}`, { cache: "no-store" });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Command status unavailable.");
  return data.state;
}

export function testDeviceWebhook() {
  return reportAction(async () => {
    if (!demoMode) return liveAction("/api/devices", { action: "test_webhook" });
    simulateWebhookTest();
    return { message: "Demo webhook test accepted." };
  });
}
