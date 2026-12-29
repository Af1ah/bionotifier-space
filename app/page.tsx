"use client";

import Link from "next/link";
import { Box, Button, Container, Group, Stack, Text, Title } from "@mantine/core";
import { BrandLogo } from "@/components/BrandLogo";
import { DemoBar } from "@/components/DemoBar";

export default function HomePage() {
  return (
    <Box py={56} px="md">
      <Container size="sm">
        <Stack align="flex-start" gap="lg">
          <BrandLogo variant="horizontal" height={32} />
          <Stack gap="xs">
            <Title order={1}>{process.env.NEXT_PUBLIC_VENUE_NAME || "BioNotifier Space"}</Title>
            <Text c="dimmed" maw={440}>Book a slot, check your membership, and see how busy the space is before you visit.</Text>
          </Stack>
          <Group gap="sm">
            <Button component={Link} href="/book">Book a slot</Button>
            <Button component={Link} href="/app" variant="default">Member area</Button>
            <Button component={Link} href="/owner" variant="subtle">Owner dashboard</Button>
          </Group>
        </Stack>
      </Container>
      <DemoBar />
    </Box>
  );
}
