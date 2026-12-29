"use client";

import { Box, Button, Group, Modal, Stack, Text } from "@mantine/core";
import type { Payment } from "@/lib/types";

export function PaymentReceipt({ payment, venueName, slotName, onClose }: {
  payment: Payment | undefined;
  venueName: string;
  slotName?: string;
  onClose: () => void;
}) {
  const details = payment ? [
    ["Venue", venueName],
    ["Member", payment.userName],
    ["Booking", slotName ?? payment.bookingId],
    ["Amount paid", new Intl.NumberFormat("en-IN", { style: "currency", currency: payment.currency }).format(payment.amount)],
    ["Receipt reference", payment.providerRef ?? payment.id],
    ...(payment.paidAt ? [["Payment confirmed", new Date(payment.paidAt).toLocaleString(undefined, {
      year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short",
    })]] : []),
  ] : [];

  function download() {
    if (!payment) return;
    const file = new Blob(["Payment receipt\n\n", details.map(([label, value]) => `${label}: ${value}`).join("\n"), "\n"], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = `receipt-${payment.id}.txt`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <Modal opened={Boolean(payment)} onClose={onClose} title="Payment receipt" centered>
      <Stack gap="lg">
        <Stack component="dl" m={0} gap="xs">
          {details.map(([label, value]) => (
            <Box key={label}>
              <Text component="dt" size="xs" c="dimmed">{label}</Text>
              <Text component="dd" m={0} size="sm" style={{ overflowWrap: "anywhere" }}>{value}</Text>
            </Box>
          ))}
        </Stack>
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>Close</Button>
          <Button onClick={download}>Download receipt</Button>
        </Group>
      </Stack>
    </Modal>
  );
}
