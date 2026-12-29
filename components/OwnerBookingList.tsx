"use client";

import { useState } from "react";
import { ActionIcon, Box, Button, Group, Menu, Stack, Text } from "@mantine/core";
import { IconDots } from "@tabler/icons-react";
import { StateText } from "@/components/StateText";
import { approveBooking, markPaymentPaidAndEnroll, rejectBooking } from "@/lib/data/actions";
import type { Booking, Payment, Slot } from "@/lib/types";

type BookingListProps = {
  bookings: Booking[];
  payments: Payment[];
  slots: Slot[];
};

export function OwnerBookingList({ bookings, payments, slots }: BookingListProps) {
  if (!bookings.length) return <Text size="sm" c="dimmed" py="sm">No matching bookings.</Text>;

  const paymentsByBooking = new Map(payments.map((payment) => [payment.bookingId, payment]));
  const slotsById = new Map(slots.map((slot) => [slot.id, slot.name]));

  return (
    <Box className="bn-table-box">
      <div className="bn-desktop-table">
        <table className="bn-table">
          <thead>
            <tr>
              <th>Member</th>
              <th>Slot</th>
              <th>Booking</th>
              <th>Payment</th>
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {bookings.map((booking) => {
              const payment = paymentsByBooking.get(booking.id);
              return (
                <tr key={booking.id}>
                  <td><BookingContact booking={booking} /></td>
                  <td><Text size="sm">{slotsById.get(booking.slotId) ?? "Slot unavailable"}</Text></td>
                  <td><StateText value={booking.status} /></td>
                  <td>{payment && <StateText value={payment.status} />}</td>
                  <td><BookingActions booking={booking} payment={payment} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="bn-mobile-list">
        {bookings.map((booking) => {
          const payment = paymentsByBooking.get(booking.id);
          return (
            <div key={booking.id} className="bn-mobile-row">
              <Stack gap={4}>
                <BookingContact booking={booking} />
                <Text size="xs" c="dimmed">{slotsById.get(booking.slotId) ?? "Slot unavailable"}</Text>
                <Group gap={8}>
                  <StateText value={booking.status} />
                  {payment && payment.status !== booking.status && <StateText value={payment.status} />}
                </Group>
              </Stack>
              <BookingActions booking={booking} payment={payment} />
            </div>
          );
        })}
      </div>
    </Box>
  );
}

function BookingContact({ booking }: { booking: Booking }) {
  return (
    <Stack gap={2}>
      <Text size="sm" fw={500}>{booking.userName}</Text>
      <Text size="xs" c="dimmed">
        {booking.userPhone} · {booking.passType === "biometric" ? "Biometric" : "QR pending"}
      </Text>
    </Stack>
  );
}

function BookingActions({ booking, payment }: { booking: Booking; payment?: Payment }) {
  const [busy, setBusy] = useState(false);
  if (booking.status !== "pending") return null;
  const collect = payment && payment.status !== "paid" ? payment : null;
  async function run(action: () => Promise<boolean>) {
    setBusy(true);
    try {
      await action();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Group gap={4} justify="flex-end" wrap="nowrap">
      <Button size="xs" loading={busy}
        onClick={() => run(() => collect
          ? markPaymentPaidAndEnroll(collect.id, booking.id)
          : approveBooking(booking.id))}>
        {collect ? "Mark paid & enroll" : "Approve"}
      </Button>
      <Menu position="bottom-end" withinPortal>
        <Menu.Target>
          <ActionIcon variant="subtle" disabled={busy} aria-label={`Actions for ${booking.userName}`}>
            <IconDots size={16} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item color="red" onClick={() => run(() => rejectBooking(booking.id))}>Reject</Menu.Item>
        </Menu.Dropdown>
      </Menu>
    </Group>
  );
}
