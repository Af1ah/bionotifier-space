"use client";

import { useEffect, useState } from "react";
import { notifications } from "@mantine/notifications";
import { queueSimulatedCommand, registerDemoDevice, simulateWebhookTest } from "@/lib/demo/store";
import type { AdmsOperation, DeviceRecord } from "@/lib/types";
import { liveAction, reportAction } from "./actions";
import { demoMode } from "./mode";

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

export function addDevice(input: { name: string; serial: string; location: string; vendor: DeviceRecord["vendor"] }) {
  return reportAction(async () => {
    if (!demoMode) return liveAction("/api/devices", { action: "register", ...input });
    registerDemoDevice(input);
    return { message: "Device registered. Initial check queued." };
  });
}

export function runDeviceCommand(deviceId: string, operation: AdmsOperation, label: string) {
  return reportAction(async () => {
    if (!demoMode) {
      await liveAction("/api/devices/commands", { deviceId, operation });
      return { message: "Command queued. Check its result in BioNotifier." };
    }
    queueSimulatedCommand({ deviceId, operation, reason: `Manual operator action: ${label}` });
    return { message: `Queued ${label.toLowerCase()}.` };
  });
}

export function testDeviceWebhook() {
  return reportAction(async () => {
    if (!demoMode) return liveAction("/api/devices", { action: "test_webhook" });
    simulateWebhookTest();
    return { message: "Demo webhook test accepted." };
  });
}
