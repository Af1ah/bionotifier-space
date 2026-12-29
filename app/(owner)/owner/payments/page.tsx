"use client";

import { useSpaceState } from "@/lib/data/space";

import { useState } from "react";
import {
  Button,
  Box,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { IconSearch } from "@tabler/icons-react";
import { markPaymentPaidAndEnroll } from "@/lib/data/actions";
import { allowListValue, sanitizeSearch } from "@/lib/list-utils";
import { StateText } from "@/components/StateText";

const PAYMENT_STATUS_ALLOW = ["all", "paid", "pending", "failed"] as const;

export default function OwnerPaymentsPage() {
  const state = useSpaceState();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<(typeof PAYMENT_STATUS_ALLOW)[number]>("all");

  const query = sanitizeSearch(search).toLowerCase();
  const filtered = state.payments.filter((p) => {
    const matchStatus = statusFilter === "all" || p.status === statusFilter;
    const matchQuery =
      !query ||
      p.userName.toLowerCase().includes(query) ||
      (p.providerRef ?? "").toLowerCase().includes(query);
    return matchStatus && matchQuery;
  });

  const totalPaid = state.payments
    .filter((p) => p.status === "paid")
    .reduce((sum, p) => sum + p.amount, 0);
  const totalPending = state.payments
    .filter((p) => p.status === "pending")
    .reduce((sum, p) => sum + p.amount, 0);

  return (
    <Stack gap="lg">
      <Title order={2}>Payments</Title>

      <SimpleGrid cols={{ base: 2 }} spacing="lg">
        <Box pb="xs" style={{ borderBottom: "1px solid var(--bn-hairline)" }}>
          <Text size="xs" c="dimmed">
            Collected
          </Text>
          <Title order={3} className="bn-tabular">
            ₹{totalPaid.toLocaleString("en-IN")}
          </Title>
        </Box>
        <Box pb="xs" style={{ borderBottom: "1px solid var(--bn-hairline)" }}>
          <Text size="xs" c="dimmed">
            Pending
          </Text>
          <Title order={3} className="bn-tabular">
            ₹{totalPending.toLocaleString("en-IN")}
          </Title>
        </Box>
      </SimpleGrid>

      <div className="bn-toolbar-2">
        <TextInput
          placeholder="Search member or reference"
          leftSection={<IconSearch size={15} />}
          value={search}
          onChange={(e) => setSearch(e.currentTarget.value)}
        />
        <Select
          value={statusFilter}
          onChange={(v) => setStatusFilter(allowListValue(v, PAYMENT_STATUS_ALLOW, "all"))}
          data={[
            { label: "All status", value: "all" },
            { label: "Paid", value: "paid" },
            { label: "Pending", value: "pending" },
            { label: "Failed", value: "failed" },
          ]}
        />
      </div>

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
              {filtered.map((p) => (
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
                  <td style={{ textAlign: "right" }}>
                    {p.status === "pending" && (
                      <Button size="xs" variant="light" onClick={() => markPaymentPaidAndEnroll(p.id, p.bookingId)}>
                        Mark paid &amp; enroll
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bn-mobile-list">
          {filtered.map((p) => (
            <div key={p.id} className="bn-mobile-row">
              <Stack gap={2}>
                <Text size="sm" fw={500}>
                  {p.userName}
                </Text>
                <Text size="xs" c="dimmed" className="bn-tabular">
                  ₹{p.amount} · {p.providerRef ?? "Awaiting payment"}
                </Text>
                <StateText value={p.status} />
              </Stack>
              {p.status === "pending" && (
                <Button size="xs" variant="light" onClick={() => markPaymentPaidAndEnroll(p.id, p.bookingId)}>
                        Mark paid &amp; enroll
                      </Button>
              )}
            </div>
          ))}
        </div>
      </Box>
    </Stack>
  );
}
