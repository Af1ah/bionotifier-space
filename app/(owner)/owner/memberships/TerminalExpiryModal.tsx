"use client";

import { useState } from "react";
import { Anchor, Button, CopyButton, Group, Modal, Stack, Text, TextInput } from "@mantine/core";
import { formatTerminalExpiry } from "@/lib/bionotifier/validity";
import { defaultTerminalTimeZone } from "@/lib/data/browser-devices";
import type { Membership } from "@/lib/types";

export function TerminalExpiryModal({ membership, onClose }: { membership: Membership; onClose: () => void }) {
  const [timeZone, setTimeZone] = useState(defaultTerminalTimeZone);
  const expiry = formatTerminalExpiry(membership.validUntil, timeZone);

  return (
    <Modal opened onClose={onClose} title="Terminal expiry" centered>
      <Stack gap="sm">
        <Text size="sm" fw={500}>{membership.userName}</Text>
        <Text size="sm" c="dimmed">
          Apply this expiry on the eSSL or ZKTeco terminal or through BioNotifier’s operator workflow.
          For a renewal, keep the start time of the current access window.
        </Text>
        <Group align="end" wrap="nowrap">
          <TextInput label="Terminal PIN" value={membership.bionotifierUid} readOnly style={{ flex: 1, minWidth: 0 }} />
          <CopyButton value={membership.bionotifierUid}>
            {({ copied, copy }) => <Button variant="default" onClick={copy}>{copied ? "Copied" : "Copy PIN"}</Button>}
          </CopyButton>
        </Group>
        <TextInput label="Terminal time zone" description="Match the time zone configured on the terminal."
          value={timeZone} onChange={(event) => setTimeZone(event.currentTarget.value)} placeholder="Asia/Kolkata"
          error={timeZone.trim() && !expiry ? "Enter a valid time zone, such as Asia/Kolkata." : undefined} />
        <Group align="end" wrap="nowrap">
          <TextInput label="Expiry on terminal" value={expiry ?? ""} readOnly style={{ flex: 1, minWidth: 0 }} />
          <CopyButton key={expiry} value={expiry ?? ""}>
            {({ copied, copy }) => <Button variant="default" disabled={!expiry} onClick={copy}>{copied ? "Copied" : "Copy expiry"}</Button>}
          </CopyButton>
        </Group>
        <Group justify="space-between">
          <Anchor href="https://bionotifier.in/docs/expiration" target="_blank" rel="noreferrer" size="sm">Expiration guide</Anchor>
          <Button onClick={onClose}>Done</Button>
        </Group>
      </Stack>
    </Modal>
  );
}
