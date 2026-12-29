"use client";

import { useSpaceState } from "@/lib/data/space";

import { useState } from "react";
import {
  ActionIcon,
  Box,
  Button,
  Group,
  Menu,
  Select,
  Stack,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { useMounted } from "@mantine/hooks";
import { IconDots, IconSearch } from "@tabler/icons-react";
import { revokeMembership } from "@/lib/data/actions";
import { allowListValue, paginateSlice, sanitizeSearch } from "@/lib/list-utils";
import { OwnerBookingNavigation } from "@/components/OwnerBookingNavigation";
import { StateText } from "@/components/StateText";
import type { Membership } from "@/lib/types";
import { TerminalExpiryModal } from "./TerminalExpiryModal";

const STATUS_ALLOW_LIST = ["all", "active", "expiring_soon", "expired", "revoked"] as const;

function MembershipActions({ membership, onExpiry }: { membership: Membership; onExpiry?: () => void }) {
  if (membership.deviceBlocked || membership.status === "revoked") return null;
  return (
    <Menu position="bottom-end" withinPortal>
      <Menu.Target>
        <ActionIcon variant="subtle" aria-label={`Actions for ${membership.userName}`}>
          <IconDots size={16} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        {onExpiry && <Menu.Item onClick={onExpiry}>Terminal expiry</Menu.Item>}
        <Menu.Item color="red" onClick={() => revokeMembership(membership.id)}>Revoke access</Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}

export default function OwnerMembershipsPage() {
  const state = useSpaceState();
  const mounted = useMounted();
  const formatExpiry = (value: string) => mounted ? new Date(value).toLocaleString(undefined, {
    year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short",
  }) : "—";
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_ALLOW_LIST)[number]>("all");
  const [page, setPage] = useState(1);
  const [expiryUserId, setExpiryUserId] = useState<string>();

  const latestByUser = new Map<string, Membership>();
  for (const membership of state.memberships) {
    if (membership.deviceBlocked || !membership.bionotifierUid || !["active", "expiring_soon"].includes(membership.status)) continue;
    const current = latestByUser.get(membership.userId);
    if (!current || Date.parse(membership.validUntil) > Date.parse(current.validUntil)) {
      latestByUser.set(membership.userId, membership);
    }
  }
  const expiryMembership = expiryUserId ? latestByUser.get(expiryUserId) : undefined;
  const expiryAction = (membership: Membership) => latestByUser.get(membership.userId)?.id === membership.id
    ? () => setExpiryUserId(membership.userId)
    : undefined;

  const query = sanitizeSearch(search).toLowerCase();
  const filtered = state.memberships.filter((m) => {
    const matchStatus = statusFilter === "all" || m.status === statusFilter;
    const matchQuery =
      !query ||
      m.userName.toLowerCase().includes(query) ||
      m.bionotifierUid.toLowerCase().includes(query) ||
      m.userPhone.toLowerCase().includes(query);
    return matchStatus && matchQuery;
  });

  const paginated = paginateSlice(filtered, page);


  return (
    <Stack gap="lg">
      <Group justify="space-between" align="center">
        <Title order={2}>Memberships</Title>
        <Text size="xs" c="dimmed" className="bn-tabular">
          {filtered.length} total
        </Text>
      </Group>

      <OwnerBookingNavigation current="memberships" />
      <Text size="sm" c="dimmed">
        Set terminal validity using the membership end date. On supported modern eSSL firmware, the per-user expiration toggle is optional.
      </Text>
      <div className="bn-toolbar-2">
        <TextInput
          aria-label="Search memberships"
          placeholder="Search name, PIN, or phone"
          leftSection={<IconSearch size={15} />}
          value={search}
          onChange={(e) => {
            setSearch(e.currentTarget.value);
            setPage(1);
          }}
        />
        <Select
          aria-label="Membership status"
          value={statusFilter}
          onChange={(v) => {
            setStatusFilter(allowListValue(v, STATUS_ALLOW_LIST, "all"));
            setPage(1);
          }}
          data={[
            { label: "All statuses", value: "all" },
            { label: "Active", value: "active" },
            { label: "Expiring soon", value: "expiring_soon" },
            { label: "Expired", value: "expired" },
            { label: "Revoked", value: "revoked" },
          ]}
        />
      </div>

      {!filtered.length && <Text c="dimmed" size="sm">No matching memberships.</Text>}
      <Box className="bn-table-box">
        <div className="bn-desktop-table">
          <table className="bn-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>PIN</th>
                <th>Phone</th>
                <th>Valid until</th>
                <th>Status</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {paginated.rows.map((m) => (
                <tr key={m.id}>
                  <td>
                    <Text size="sm" fw={500}>
                      {m.userName}
                    </Text>
                  </td>
                  <td>
                    <Text size="xs" ff="monospace" c="dimmed">
                      {m.bionotifierUid}
                    </Text>
                  </td>
                  <td>
                    <Text size="xs" c="dimmed" className="bn-tabular">
                      {m.userPhone}
                    </Text>
                  </td>
                  <td>
                    <Text size="sm" c="dimmed" className="bn-tabular">
                      {formatExpiry(m.validUntil)}
                    </Text>
                  </td>
                  <td>
                    <StateText value={m.deviceBlocked ? "blocked" : m.status} />
                  </td>
                  <td style={{ textAlign: "right" }}>
                    <MembershipActions membership={m} onExpiry={expiryAction(m)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bn-mobile-list">
          {paginated.rows.map((m) => (
            <div key={m.id} className="bn-mobile-row">
              <Stack gap={2}>
                <Text size="sm" fw={500}>
                  {m.userName}
                </Text>
                <Text size="xs" ff="monospace" c="dimmed">
                  PIN {m.bionotifierUid} · {m.userPhone}
                </Text>
                <Text size="xs" c="dimmed">
                  Valid until {formatExpiry(m.validUntil)}
                </Text>
                <StateText value={m.deviceBlocked ? "blocked" : m.status} />
              </Stack>
              <MembershipActions membership={m} onExpiry={expiryAction(m)} />
            </div>
          ))}
        </div>
      </Box>

      {(paginated.hasPrev || paginated.hasNext) && (
        <Group justify="flex-end" gap="xs">
          <Button
            size="xs"
            variant="default"
            disabled={!paginated.hasPrev}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Previous
          </Button>
          <Button
            size="xs"
            variant="default"
            disabled={!paginated.hasNext}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </Group>
      )}
      {expiryMembership && <TerminalExpiryModal membership={expiryMembership} onClose={() => setExpiryUserId(undefined)} />}
    </Stack>
  );
}
