"use client";

import { useSpaceState } from "@/lib/data/space";

import Link from "next/link";
import { Box, Button, Group, Stack, Text, Title } from "@mantine/core";
import { StateText } from "@/components/StateText";

export default function ClientBookingsPage() {
  const state = useSpaceState();

  const bookings = state.bookings.filter((booking) => booking.userId === state.activeClientUserId);

  return (
    <Stack gap="lg">
      <Group justify="space-between">
        <Title order={2}>Bookings</Title>
        <Button component={Link} href="/book" size="sm">Book a slot</Button>
      </Group>
      {bookings.length === 0 && <Text c="dimmed">No bookings yet.</Text>}

      <Box className="bn-table-box">
        <div className="bn-desktop-table">
          <table className="bn-table">
            <thead>
              <tr>
                <th>Slot</th>
                <th>Credential</th>
                <th>Sync</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {bookings.map((b) => {
                const slot = state.slots.find((s) => s.id === b.slotId);
                return (
                  <tr key={b.id}>
                    <td>
                      <Text size="sm" fw={500}>
                        {slot?.name ?? "Slot"}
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
                      <StateText value={b.deviceSyncStatus} />
                    </td>
                    <td>
                      <StateText value={b.status} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="bn-mobile-list">
          {bookings.map((b) => {
            const slot = state.slots.find((s) => s.id === b.slotId);
            return (
              <div key={b.id} className="bn-mobile-row">
                <Stack gap={2}>
                  <Text size="sm" fw={500}>
                    {slot?.name ?? "Slot"}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {b.passType === "biometric" ? "Biometric" : "QR (pending)"}
                  </Text>
                  <StateText value={b.status} />
                </Stack>
              </div>
            );
          })}
        </div>
      </Box>
    </Stack>
  );
}
