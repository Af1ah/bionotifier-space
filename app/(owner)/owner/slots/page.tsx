"use client";

import { useSpaceState } from "@/lib/data/space";

import { useState } from "react";
import {
  ActionIcon,
  Box,
  Button,
  Group,
  Menu,
  Modal,
  NumberInput,
  Stack,
  Switch,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { notifications } from "@mantine/notifications";
import { IconDots, IconPlus } from "@tabler/icons-react";
import { saveSlot } from "@/lib/data/actions";
import type { Slot } from "@/lib/types";
import { StateText } from "@/components/StateText";

export default function OwnerSlotsPage() {
  const state = useSpaceState();
  const [opened, { open, close }] = useDisclosure(false);

  const [name, setName] = useState("");
  const [capacity, setCapacity] = useState<number | string>(30);
  const [price, setPrice] = useState<number | string>(1500);
  const [startTime, setStartTime] = useState("06:00");
  const [endTime, setEndTime] = useState("10:00");
  const [durationDays, setDurationDays] = useState<number | string>(30);
  const [autoApprove, setAutoApprove] = useState(false);

  const [editing, setEditing] = useState<string>();
  const [saving, setSaving] = useState(false);

  function openSlot(slot?: Slot) {
    setEditing(slot?.id);
    setName(slot?.name ?? "");
    setCapacity(slot?.capacity ?? 30);
    setPrice(slot?.price ?? 1500);
    setStartTime(slot?.startTime ?? "06:00");
    setEndTime(slot?.endTime ?? "10:00");
    setDurationDays(slot?.durationDays ?? 30);
    setAutoApprove(slot?.autoApprove ?? false);
    open();
  }

  const handleAdd = async () => {
    if (!name.trim()) {
      notifications.show({
        title: "Name required",
        message: "Enter a slot name.",
        color: "red",
      });
      return;
    }
    setSaving(true);
    try {
      const success = await saveSlot({
        name, capacity: Number(capacity), price: Number(price), startTime, endTime,
        durationDays: Number(durationDays), autoApprove,
      }, editing);
      if (success) close();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="center">
        <Title order={2}>Slots</Title>
        <Button size="sm" leftSection={<IconPlus size={15} />} onClick={() => openSlot()}>
          Add slot
        </Button>
      </Group>

      <Box className="bn-table-box">
        <div className="bn-desktop-table">
          <table className="bn-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Hours</th>
                <th>Capacity</th>
                <th>Price</th>
                <th>Approval</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {state.slots.map((s) => (
                <tr key={s.id}>
                  <td>
                    <Text size="sm" fw={500}>
                      {s.name}
                    </Text>
                  </td>
                  <td className="bn-tabular">
                    <Text size="sm" c="dimmed">
                      {s.startTime} – {s.endTime}
                    </Text>
                  </td>
                  <td className="bn-tabular">{s.capacity}</td>
                  <td className="bn-tabular">₹{s.price}</td>
                  <td>
                    <StateText
                      value={s.autoApprove ? "active" : "pending"}
                      label={s.autoApprove ? "Auto" : "Manual"}
                    />
                  </td>
                  <td style={{ textAlign: "right" }}>
                    <Menu position="bottom-end" withinPortal>
                      <Menu.Target>
                        <ActionIcon variant="subtle" aria-label={`Actions for ${s.name}`}>
                          <IconDots size={16} />
                        </ActionIcon>
                      </Menu.Target>
                      <Menu.Dropdown>
                        <Menu.Item onClick={() => openSlot(s)}>Edit slot</Menu.Item>
                      </Menu.Dropdown>
                    </Menu>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bn-mobile-list">
          {state.slots.map((s) => (
            <div key={s.id} className="bn-mobile-row">
              <Stack gap={2}>
                <Text size="sm" fw={500}>
                  {s.name}
                </Text>
                <Text size="xs" c="dimmed" className="bn-tabular">
                  {s.startTime} – {s.endTime} · Cap {s.capacity} · ₹{s.price}
                </Text>
                <StateText
                  value={s.autoApprove ? "active" : "pending"}
                  label={s.autoApprove ? "Auto" : "Manual"}
                />
              </Stack>
              <Menu position="bottom-end" withinPortal>
                <Menu.Target>
                  <ActionIcon variant="subtle" aria-label={`Actions for ${s.name}`}>
                    <IconDots size={16} />
                  </ActionIcon>
                </Menu.Target>
                <Menu.Dropdown>
                  <Menu.Item onClick={() => openSlot(s)}>Edit slot</Menu.Item>
                </Menu.Dropdown>
              </Menu>
            </div>
          ))}
        </div>
      </Box>

      {/* Creation form in centered modal dialog (bio-lite DESIGN.md §4) */}
      <Modal opened={opened} onClose={close} title={editing ? "Edit slot" : "Add slot"} centered>
        <Stack gap="sm">
          <TextInput
            label="Name"
            placeholder="Afternoon Batch"
            value={name}
            onChange={(e) => setName(e.currentTarget.value)}
            required
          />
          <Group grow>
            <NumberInput label="Capacity" value={capacity} onChange={setCapacity} min={1} />
            <NumberInput label="Price (₹)" value={price} onChange={setPrice} min={0} />
          </Group>
          <Group grow>
            <TextInput label="Start" value={startTime} onChange={(e) => setStartTime(e.currentTarget.value)} />
            <TextInput label="End" value={endTime} onChange={(e) => setEndTime(e.currentTarget.value)} />
          </Group>
          <NumberInput label="Duration (days)" value={durationDays} onChange={setDurationDays} min={1} />
          <Switch
            label="Auto-approve after payment"
            checked={autoApprove}
            onChange={(e) => setAutoApprove(e.currentTarget.checked)}
          />
          <Group justify="flex-end" mt="xs">
            <Button variant="default" onClick={close}>
              Cancel
            </Button>
            <Button loading={saving} onClick={handleAdd}>{editing ? "Save slot" : "Add slot"}</Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}
