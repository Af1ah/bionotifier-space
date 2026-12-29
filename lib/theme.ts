import { createTheme } from "@mantine/core";

export const theme = createTheme({
  primaryColor: "dark",
  defaultRadius: "md",
  fontFamily: "var(--font-geist-sans), system-ui, -apple-system, sans-serif",
  fontFamilyMonospace: "var(--font-geist-mono), ui-monospace, monospace",
  headings: {
    fontFamily: "var(--font-geist-sans), system-ui, -apple-system, sans-serif",
    fontWeight: "600",
  },
  components: {
    Button: {
      defaultProps: {
        radius: "md",
      },
      classNames: {
        root: "bn-pressable",
      },
    },
    ActionIcon: {
      defaultProps: {
        radius: "md",
      },
      classNames: {
        root: "bn-pressable",
      },
    },
    Card: {
      defaultProps: {
        radius: "md",
        withBorder: true,
        padding: "md",
      },
    },
    Badge: {
      defaultProps: {
        radius: "sm",
        variant: "light",
      },
    },
  },
});
