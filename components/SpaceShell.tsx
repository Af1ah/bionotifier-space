"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ActionIcon,
  AppShell,
  Box,
  Button,
  Group,
  NavLink,
  Stack,
  Text,
  useMantineColorScheme,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import {
  IconCalendarStats,
  IconCpu,
  IconCreditCard,
  IconDashboard,
  IconLayoutSidebarLeftCollapse,
  IconMoon,
  IconQrcode,
  IconSun,
  IconUsers,
} from "@tabler/icons-react";
import { BrandLogo } from "./BrandLogo";
import { DemoBar } from "./DemoBar";
import { notifications } from "@mantine/notifications";
import { signOut, workspaceLabel, workspaceName } from "@/lib/data/browser-auth";

interface NavItem {
  label: string;
  href: string;
  icon: "dashboard" | "devices" | "slots" | "members" | "payments" | "pass" | "bookings";
}

const OWNER_NAV: NavItem[] = [
  { label: "Command", href: "/owner", icon: "dashboard" },
  { label: "Devices", href: "/owner/devices", icon: "devices" },
  { label: "Slots", href: "/owner/slots", icon: "slots" },
  { label: "Bookings", href: "/owner/bookings", icon: "bookings" },
  { label: "Payments", href: "/owner/payments", icon: "payments" },
];

const CLIENT_NAV: NavItem[] = [
  { label: "Home", href: "/app", icon: "dashboard" },
  { label: "Pass", href: "/app/pass", icon: "pass" },
  { label: "Bookings", href: "/app/bookings", icon: "bookings" },
  { label: "Payments", href: "/app/payments", icon: "payments" },
];

function renderIcon(name: NavItem["icon"], size = 18) {
  switch (name) {
    case "dashboard":
      return <IconDashboard size={size} stroke={1.75} />;
    case "devices":
      return <IconCpu size={size} stroke={1.75} />;
    case "slots":
      return <IconCalendarStats size={size} stroke={1.75} />;
    case "members":
      return <IconUsers size={size} stroke={1.75} />;
    case "payments":
      return <IconCreditCard size={size} stroke={1.75} />;
    case "pass":
      return <IconQrcode size={size} stroke={1.75} />;
    case "bookings":
      return <IconCalendarStats size={size} stroke={1.75} />;
  }
}

export function SpaceShell({
  role,
  children,
}: {
  role: "owner" | "client";
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [railOpen, { toggle: toggleRail }] = useDisclosure(true);
  const { colorScheme, toggleColorScheme } = useMantineColorScheme();

  const items = role === "owner" ? OWNER_NAV : CLIENT_NAV;

  return (
    <AppShell
      header={{ height: 60 }}
      navbar={{
        width: 232,
        breakpoint: "sm",
        collapsed: { mobile: true, desktop: !railOpen },
      }}
      padding="md"
    >
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between" align="center" className="bn-topbar">
          <Group gap="sm" align="center">
            <ActionIcon
              variant="subtle"
              visibleFrom="sm"
              onClick={toggleRail}
              aria-label="Toggle navigation rail"
            >
              <IconLayoutSidebarLeftCollapse size={18} />
            </ActionIcon>
            <Link href="/" className="bn-brand-link" aria-label="BioNotifier Space home">
              <BrandLogo variant="horizontal" height={24} />
            </Link>
          </Group>

          <Group gap="sm" align="center">
            <Text size="xs" c="dimmed">
              {role === "owner" ? "Owner" : "Client"}
            </Text>
            <ActionIcon
              variant="subtle"
              onClick={() => toggleColorScheme()}
              aria-label="Toggle color scheme"
            >
              {colorScheme === "dark" ? <IconSun size={18} /> : <IconMoon size={18} />}
            </ActionIcon>
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="sm">
        <Stack gap={4} justify="space-between" h="100%">
          <Stack gap={4}>
            {items.map((item) => {
              const active =
                item.href === `/${role}` || item.href === "/app"
                  ? pathname === item.href
                  : pathname.startsWith(item.href) || (item.href === "/owner/bookings" && pathname === "/owner/memberships");

              return (
                <NavLink
                  key={item.href}
                  component={Link}
                  href={item.href}
                  label={item.label}
                  leftSection={renderIcon(item.icon)}
                  active={active}
                  style={{ borderRadius: 8 }}
                />
              );
            })}
          </Stack>

          <Box
            pt="sm"
            style={{
              borderTop: "1px solid var(--bn-hairline)",
            }}
          >
            <Stack gap="xs">
              <div>
                <Text size="xs" fw={600}>
                  {workspaceName}
                </Text>
                <Text size="xs" c="dimmed">
                  {workspaceLabel}
                </Text>
              </div>
              <Button
                variant="subtle"
                size="xs"
                justify="flex-start"
                px={0}
                onClick={async () => {
                  try {
                    await signOut();
                    router.push("/signin");
                    router.refresh();
                  } catch {
                    notifications.show({ message: "Could not sign out. Try again.", color: "red" });
                  }
                }}
              >
                Sign out
              </Button>
            </Stack>
          </Box>
        </Stack>
      </AppShell.Navbar>

      <AppShell.Main pb={96}>
        <Box maw={1040} mx="auto">
          {children}
        </Box>
      </AppShell.Main>

      {/* Sticky mobile bottom tab bar — instant switches (plans/002) */}
      <Box
        hiddenFrom="sm"
        style={{
          position: "fixed",
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 150,
          borderTop: "1px solid var(--bn-hairline)",
          backgroundColor: "var(--mantine-color-body)",
          paddingBottom: "env(safe-area-inset-bottom)",
        }}
      >
        <Group grow gap={0} h={60}>
          {items.map((item) => {
            const active =
              item.href === "/owner" || item.href === "/app"
                ? pathname === item.href
                : pathname.startsWith(item.href) || (item.href === "/owner/bookings" && pathname === "/owner/memberships");

            return (
              <Link
                key={item.href}
                href={item.href}
                className="bn-pressable"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 2,
                  height: "100%",
                  textDecoration: "none",
                  color: active
                    ? "var(--mantine-color-text)"
                    : "var(--mantine-color-dimmed)",
                  transition: "color 120ms ease",
                }}
              >
                {renderIcon(item.icon, 20)}
                <Text size="xs" fw={active ? 600 : 400}>
                  {item.label}
                </Text>
              </Link>
            );
          })}
        </Group>
      </Box>

      <DemoBar />
    </AppShell>
  );
}
