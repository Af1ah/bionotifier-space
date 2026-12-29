"use client";

import { useState } from "react";
import { useSpaceState } from "@/lib/data/space";

import { Box, Button, Group, Stack, Text, Title } from "@mantine/core";
import { PaymentReceipt } from "@/components/PaymentReceipt";
import { RenewButton } from "@/components/RenewButton";
import { StateText } from "@/components/StateText";

export default function ClientPaymentsPage() {
  const state = useSpaceState();
  const [receiptId, setReceiptId] = useState<string>();

  const payments = state.payments.filter((p) => p.userId === state.activeClientUserId);
  const canRenew = state.memberships.some((m) => m.userId === state.activeClientUserId && m.status !== "revoked");

  const receipt = payments.find((payment) => payment.id === receiptId && payment.status === "paid");
  const receiptBooking = state.bookings.find((booking) => booking.id === receipt?.bookingId);
  const receiptSlot = state.slots.find((slot) => slot.id === receiptBooking?.slotId);
  const receiptButton = (id: string) => (
    <Button size="xs" variant="subtle" onClick={() => setReceiptId(id)}>View receipt</Button>
  );

  return (
    <Stack gap="lg">
      <Group justify="space-between">
        <Title order={2}>Payments</Title>
        {canRenew && <RenewButton />}
      </Group>
      {payments.length === 0 && <Text c="dimmed">No payments yet.</Text>}

      <Box className="bn-table-box">
        <div className="bn-desktop-table">
          <table className="bn-table">
            <thead>
              <tr>
                <th>Member</th>
                <th>Reference</th>
                <th>Amount</th>
                <th>Status</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id}>
                  <td>
                    <Text size="sm" fw={500}>
                      {p.userName}
                    </Text>
                  </td>
                  <td>
                    <Text size="xs" ff="monospace" c="dimmed">
                      {p.providerRef ?? "—"}
                    </Text>
                  </td>
                  <td className="bn-tabular">₹{p.amount}</td>
                  <td>
                    <StateText value={p.status} />
                  </td>
                  <td style={{ textAlign: "right" }}>{p.status === "paid" && receiptButton(p.id)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bn-mobile-list">
          {payments.map((p) => (
            <div key={p.id} className="bn-mobile-row">
              <Stack gap={2}>
                <Text size="sm" fw={500}>
                  {p.userName}
                </Text>
                <Text size="xs" c="dimmed" className="bn-tabular">
                  ₹{p.amount} · {p.providerRef ?? "Pending"}
                </Text>
              </Stack>
              <Stack align="flex-end" gap={4}>
                <StateText value={p.status} />
                {p.status === "paid" && receiptButton(p.id)}
              </Stack>
            </div>
          ))}
        </div>
      </Box>
      <PaymentReceipt
        payment={receipt}
        venueName={state.venueName}
        slotName={receiptSlot?.name}
        onClose={() => setReceiptId(undefined)}
      />
    </Stack>
  );
}
