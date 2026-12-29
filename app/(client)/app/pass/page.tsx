"use client";

import { useSpaceState } from "@/lib/data/space";

import { Box, Stack, Text, Title } from "@mantine/core";
import { QRCodeSVG } from "qrcode.react";
import { SyncStatusBadge } from "@/components/SyncStatusBadge";
import { StateText } from "@/components/StateText";

export default function ClientPassPage() {
  const state = useSpaceState();
  const member =
    state.memberships.find((m) => m.userId === state.activeClientUserId);
  const booking =
    state.bookings.find((b) => b.userId === state.activeClientUserId);

  return (
    <Stack gap="lg" align="center">
      <Stack gap={4} ta="center">
        <Title order={2}>Access pass</Title>
        <Text size="sm" c="dimmed">
          The eSSL terminal uses biometric access.
        </Text>
      </Stack>

      <Stack gap="md" align="center" maw={340} w="100%">
        {member?.status === "revoked" ? <StateText value="revoked" /> : <SyncStatusBadge status={booking?.deviceSyncStatus ?? "pending"} />}

        {/* QR preview intentionally marked pending — will be wired to barrier later */}
        <Box
          p="md"
          style={{
            backgroundColor: "#ffffff",
            borderRadius: 12,
            border: "1px solid rgba(0,0,0,0.08)",
            opacity: 0.55,
          }}
        >
          <QRCodeSVG
            value={booking?.qrToken ?? "BN-QR-PENDING"}
            size={180}
            bgColor="#ffffff"
            fgColor="#111111"
            level="M"
          />
        </Box>

        <StateText value="planned" label="QR pass: Pending (later)" />

        <Stack gap={2} ta="center">
          <Text fw={600}>{member?.userName}</Text>
          <Text size="xs" c="dimmed" ff="monospace">
            PIN {member?.bionotifierUid || "Pending"}
          </Text>
          <Text size="xs" c="dimmed" className="bn-tabular">
            Valid until {member ? new Date(member.validUntil).toLocaleDateString() : "—"}
          </Text>
        </Stack>
      </Stack>
    </Stack>
  );
}
