"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Alert, Box, Button, Checkbox, Container, FileInput, Group, Loader, Radio, SegmentedControl,
  Stack, Text, TextInput, Title,
} from "@mantine/core";
import { IconUpload } from "@tabler/icons-react";
import { submitBooking } from "@/lib/data/actions";
import type { BookingStatus } from "@/lib/types";
import { useSpaceData } from "@/lib/data/space";
import { BrandLogo } from "@/components/BrandLogo";
import { DemoBar } from "@/components/DemoBar";

export default function PublicBookingPage() {
  const { state, loading, error } = useSpaceData("public");
  const [selectedSlotId, setSelectedSlotId] = useState("");
  const [passType, setPassType] = useState<"biometric" | "qr">("biometric");
  const [selfie, setSelfie] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<BookingStatus | null>(null);
  const attempt = useRef<{ details: string; photo: File | null; id: string } | null>(null);
  const [issue, setIssue] = useState("");
  const slot = state.slots.find((item) => item.id === selectedSlotId) ?? state.slots[0];

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!slot || submitting) return;
    const fields = new FormData(event.currentTarget);
    setIssue("");
    setSubmitting(true);
    try {
      const input = {
        fullName: String(fields.get("name") ?? "").trim(),
        phone: String(fields.get("phone") ?? "").trim(),
        email: String(fields.get("email") ?? "").trim(),
        slotId: slot.id, passType, photo: passType === "biometric" ? selfie : null,
      };
      const details = JSON.stringify([input.fullName, input.phone, input.email, input.slotId, input.passType]);
      if (attempt.current?.details !== details || attempt.current.photo !== input.photo) {
        attempt.current = { details, photo: input.photo, id: crypto.randomUUID() };
      }
      setStatus(await submitBooking({ ...input, requestId: attempt.current.id }));
    } catch (error) {
      setIssue(error instanceof Error ? error.message : "Booking is unavailable. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Box py="xl" px="md" pb={100}>
      <Container size="xs">
        <Stack gap="lg">
          <Group justify="space-between">
            <Link href="/" aria-label="BioNotifier Space home"><BrandLogo variant="horizontal" height={24} /></Link>
            <Button component={Link} href="/app/bookings" variant="subtle" size="sm">My bookings</Button>
          </Group>
          {status ? (
            <Stack gap="sm" role="status">
              <Title order={1}>{status === "approved" ? "Booking confirmed" : status === "rejected" ? "Booking declined" : "Booking request received"}</Title>
              <Text c="dimmed">
                Use the email you entered to sign in and see your booking and payment status.
              </Text>
              <Button component={Link} href="/app/bookings">View my booking</Button>
            </Stack>
          ) : (
            <>
              <Title order={1}>Book access</Title>
              {loading ? <Loader aria-label="Loading slots" /> : error ? (
                <Alert color="red">Slots could not be loaded. Refresh this page to try again.</Alert>
              ) : !slot ? (
                <Text c="dimmed">There are no slots open for booking.</Text>
              ) : (
                <form onSubmit={handleSubmit}>
                  <Stack gap="md">
                  <Radio.Group label="Choose a slot" value={slot.id} onChange={setSelectedSlotId}>
                    <Stack gap="xs" mt="xs">
                      {state.slots.map((item) => (
                        <Radio.Card key={item.id} value={item.id} p="sm" className="bn-booking-slot">
                          <Group wrap="nowrap">
                            <Radio.Indicator />
                            <Stack gap={2} style={{ flex: 1 }}>
                              <Text fw={600}>{item.name}</Text>
                              <Text size="sm" c="dimmed">{item.startTime}–{item.endTime} · {item.durationDays} days</Text>
                            </Stack>
                            <Text fw={600} className="bn-tabular">₹{item.price}</Text>
                          </Group>
                        </Radio.Card>
                      ))}
                    </Stack>
                  </Radio.Group>
                  <TextInput label="Name" name="name" autoComplete="name" minLength={2} maxLength={100} required />
                  <TextInput label="Phone" name="phone" type="tel" autoComplete="tel" minLength={7} maxLength={24} required />
                  <TextInput label="Email" name="email" type="email" autoComplete="email" required />
                  <SegmentedControl
                    aria-label="Access method"
                    value={passType}
                    onChange={(value) => { setPassType(value === "qr" ? "qr" : "biometric"); }}
                    data={[{ value: "biometric", label: "Biometric" }, { value: "qr", label: "QR pass (pending)" }]}
                  />
                  {passType === "biometric" ? (
                    <>
                      <FileInput
                        label="Selfie for face enrollment"
                        description="Optional. Use a clear, front-facing JPEG, PNG or WebP, at least 160 × 160 pixels and up to 2 MiB."
                        placeholder="Take or upload a photo"
                        accept="image/jpeg,image/png,image/webp"
                        capture="user"
                        leftSection={<IconUpload size={16} />}
                        value={selfie}
                        onChange={setSelfie}
                        clearable
                      />
                      {selfie && <Checkbox required label="I agree to share this photo with the venue and BioNotifier for access enrollment." />}
                    </>
                  ) : <Text size="sm" c="dimmed">QR access is pending device support.</Text>}
                  {issue && <Alert color="red" role="alert">{issue}</Alert>}
                  <Button type="submit" size="md" loading={submitting}>Request booking · ₹{slot.price}</Button>
                  </Stack>
                </form>
              )}
            </>
          )}
        </Stack>
      </Container>
      <DemoBar />
    </Box>
  );
}
