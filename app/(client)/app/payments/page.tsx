"use client";

import { useSpaceState } from "@/lib/data/space";

import { Box, Group, Stack, Text, Title } from "@mantine/core";
import { RenewButton } from "@/components/RenewButton";
import { StateText } from "@/components/StateText";

export default function ClientPaymentsPage() {
  const state = useSpaceState();

  const payments = state.payments.filter((p) => p.userId === state.activeClientUserId);
  const canRenew = state.memberships.some((m) => m.userId === state.activeClientUserId && m.status !== "revoked");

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
              <StateText value={p.status} />
            </div>
          ))}
        </div>
      </Box>
    </Stack>
  );
}
