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
import { createClient } from "@/lib/supabase/client";
import { afterSignIn } from "@/lib/data/after-sign-in";
import { BrandLogo } from "@/components/BrandLogo";
import { StateText } from "@/components/StateText";

const IS_DEMO = process.env.NEXT_PUBLIC_DEMO_MODE !== "false";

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

    if (IS_DEMO) {
      notifications.show({
        title: "Demo Mode active",
        message: "Supabase Auth is skipped locally. Switch directly to Owner or Client.",
        color: "dark",
      });
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();

      if (mode === "magic") {
        const redirectTo = `${window.location.origin}/auth/callback${
          nextPath ? `?next=${encodeURIComponent(nextPath)}` : ""
        }`;
        const { error } = await supabase.auth.signInWithOtp({
          email: email.trim(),
          options: { emailRedirectTo: redirectTo },
        });
        if (error) {
          notifications.show({ title: "Sign-in failed", message: error.message, color: "red" });
          return;
        }
        setMagicSent(true);
        return;
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error || !data.user) {
        notifications.show({
          title: "Sign-in failed",
          message: error?.message ?? "Invalid credentials.",
          color: "red",
        });
        return;
      }

      // Source of truth: public.profiles.role ('owner' | 'client')
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", data.user.id)
        .maybeSingle();

      const role = profile?.role === "owner" ? "owner" : "client";
      router.push(afterSignIn(nextPath, role));
      router.refresh();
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
            <Title order={2}>Sign in</Title>
            <Text size="sm" c="dimmed">
              Routes automatically to Owner Command or Client App from your profile role.
            </Text>
          </Stack>

          {callbackError && (
            <Alert color="red" variant="light">
              Sign-in link expired or invalid. Please try again.
            </Alert>
          )}

          {IS_DEMO && (
            <Box
              p="sm"
              style={{
                borderRadius: 8,
                border: "1px solid var(--bn-hairline)",
              }}
            >
              <Stack gap="xs">
                <Group justify="space-between">
                  <Text size="xs" fw={600}>
                    Demo Mode active
                  </Text>
                  <StateText value="pending" label="Auth bypassed locally" />
                </Group>
                <Text size="xs" c="dimmed">
                  When <code>NEXT_PUBLIC_DEMO_MODE=false</code>, this screen signs in via Supabase
                  Auth and checks <code>profiles.role</code>.
                </Text>
                <Group grow>
                  <Button component={Link} href="/owner" size="xs">
                    Enter as Owner
                  </Button>
                  <Button component={Link} href="/app" size="xs" variant="default">
                    Enter as Client
                  </Button>
                </Group>
              </Stack>
            </Box>
          )}

          {magicSent ? (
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
