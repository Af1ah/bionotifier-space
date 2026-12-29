"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import {
  Alert,
  Box,
  Button,
  Container,
  Divider,
  Group,
  PasswordInput,
  SegmentedControl,
  Stack,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconArrowLeft, IconMail } from "@tabler/icons-react";
import { previewDestinations, signIn } from "@/lib/data/browser-auth";
import { BrandLogo } from "@/components/BrandLogo";
import { StateText } from "@/components/StateText";

function SignInForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next");
  const callbackError = searchParams.get("error");

  const [mode, setMode] = useState<"password" | "magic">("magic");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [magicSent, setMagicSent] = useState(false);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!email.trim()) {
      notifications.show({
        title: "Email required",
        message: "Enter your email address.",
        color: "red",
      });
      return;
    }

    setLoading(true);
    try {
      const result = await signIn({ mode, email: email.trim(), password, next: nextPath });
      if (result.kind === "sent") {
        setMagicSent(true);
      } else {
        router.push(result.href);
        router.refresh();
      }
    } catch (error) {
      notifications.show({
        title: "Sign-in failed",
        message: error instanceof Error ? error.message : "Try again.",
        color: "red",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box py={56} px="md">
      <Container size="xs">
        <Stack gap="lg">
          <Group justify="space-between" align="center" className="bn-topbar">
            <Link href="/" className="bn-brand-link" aria-label="BioNotifier Space home">
              <BrandLogo variant="horizontal" height={24} />
            </Link>
            <Button
              component={Link}
              href="/"
              variant="subtle"
              size="xs"
              leftSection={<IconArrowLeft size={14} />}
            >
              Back
            </Button>
          </Group>

          <Stack gap={4}>
            <Title order={2}>{previewDestinations ? "Explore the demo" : "Sign in"}</Title>
          </Stack>

          {callbackError && !previewDestinations && (
            <Alert color="red" variant="light">
              Sign-in link expired or invalid. Please try again.
            </Alert>
          )}

          {previewDestinations ? (
            <Group grow>
              {previewDestinations.map((destination) => (
                <Button key={destination.href} component={Link} href={destination.href}
                  variant={destination.href === "/owner" ? "filled" : "default"}>
                  {destination.label}
                </Button>
              ))}
            </Group>
          ) : magicSent ? (
            <Stack gap="sm" className="bn-step-enter">
              <Group gap="xs">
                <IconMail size={18} stroke={1.75} />
                <StateText value="sent" label="Check your email" />
              </Group>
              <Text size="sm" c="dimmed">
                We sent a sign-in link to <strong>{email}</strong>. Open it to enter your
                dashboard.
              </Text>
              <Button variant="default" size="xs" onClick={() => setMagicSent(false)}>
                Use another email
              </Button>
            </Stack>
          ) : (
            <form onSubmit={handleSignIn}>
              <Stack gap="md">
                <SegmentedControl
                  value={mode}
                  onChange={(v) => setMode(v as "password" | "magic")}
                  data={[
                    { value: "password", label: "Password" },
                    { value: "magic", label: "Magic link" },
                  ]}
                />

                <TextInput
                  label="Email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.currentTarget.value)}
                  required
                />

                {mode === "password" && (
                  <PasswordInput
                    label="Password"
                    placeholder="Your password"
                    value={password}
                    onChange={(e) => setPassword(e.currentTarget.value)}
                    required
                  />
                )}

                <Button type="submit" fullWidth loading={loading}>
                  {mode === "magic" ? "Send sign-in link" : "Sign in"}
                </Button>
              </Stack>
            </form>
          )}

          <Divider />

          <Group justify="space-between">
            <Text size="xs" c="dimmed">
              New member?
            </Text>
            <Button component={Link} href="/book" size="xs" variant="subtle">
              Book a pass
            </Button>
          </Group>
        </Stack>
      </Container>
    </Box>
  );
}

export default function SignInPage() {
  return (
    <Suspense fallback={null}>
      <SignInForm />
    </Suspense>
  );
}
