"use client";

import { useState } from "react";
import { Group, Pagination, Select, Stack, Text, TextInput, Title } from "@mantine/core";
import { IconSearch } from "@tabler/icons-react";
import { OwnerBookingList } from "@/components/OwnerBookingList";
import { OwnerBookingNavigation } from "@/components/OwnerBookingNavigation";
import { useSpaceState } from "@/lib/data/space";
import { allowListValue, LIST_PAGE_SIZE, paginateSlice, sanitizeSearch } from "@/lib/list-utils";

const statuses = ["all", "pending", "approved", "rejected"] as const;

export default function OwnerBookingsPage() {
  const state = useSpaceState();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<(typeof statuses)[number]>("all");
  const [page, setPage] = useState(1);

  const query = sanitizeSearch(search).toLowerCase();
  const filtered = state.bookings.filter((booking) =>
    (status === "all" || booking.status === status) &&
    (booking.userName.toLowerCase().includes(query) || booking.userPhone.includes(query)));
  const totalPages = Math.max(1, Math.ceil(filtered.length / LIST_PAGE_SIZE));
  const results = paginateSlice(filtered, Math.min(page, totalPages));

  return (
    <Stack gap="lg">
      <Group justify="space-between">
        <Title order={2}>Bookings</Title>
        <Text c="dimmed" size="xs" className="bn-tabular">{filtered.length} total</Text>
      </Group>
      <OwnerBookingNavigation current="bookings" />
      <div className="bn-toolbar-2">
        <TextInput aria-label="Search bookings" placeholder="Search name or phone"
          leftSection={<IconSearch size={15} />} value={search}
          onChange={(event) => {
            setSearch(event.currentTarget.value);
            setPage(1);
          }} />
        <Select aria-label="Booking status" value={status}
          data={[
            { label: "All statuses", value: "all" },
            { label: "Pending", value: "pending" },
            { label: "Approved", value: "approved" },
            { label: "Rejected", value: "rejected" },
          ]}
          onChange={(value) => {
            setStatus(allowListValue(value, statuses, "all"));
            setPage(1);
          }} />
      </div>
      <OwnerBookingList bookings={results.rows} payments={state.payments} slots={state.slots} />
      {totalPages > 1 && <Pagination value={results.page} total={totalPages} onChange={setPage} />}
    </Stack>
  );
}
