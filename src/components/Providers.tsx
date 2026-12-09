"use client";

import type { ReactNode } from "react";
import {
  ActionIcon,
  Button,
  Card,
  MantineProvider,
  createTheme,
  type CSSVariablesResolver,
  type MantineColorsTuple,
} from "@mantine/core";
import { Notifications } from "@mantine/notifications";

// iOS system blue: #007AFF in light mode (shade 6), #0A84FF in dark mode (shade 5).
const systemBlue: MantineColorsTuple = [
  "#e6f2ff", "#cce4ff", "#99c9ff", "#66adff", "#3392ff", "#0A84FF", "#007AFF", "#0062cc", "#004999", "#003166",
];

const font = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "Helvetica Neue", system-ui, sans-serif';

const theme = createTheme({
  fontFamily: font,
  headings: { fontFamily: font, fontWeight: "700" },
  colors: { ios: systemBlue },
  primaryColor: "ios",
  primaryShade: { light: 6, dark: 5 },
  defaultRadius: "md",
  // Rounder, concentric shapes: list sections/cards 26, capsule controls.
  radius: { xs: "4px", sm: "8px", md: "12px", lg: "26px", xl: "999px" },
  fontSizes: { xs: "12px", sm: "15px", md: "17px", lg: "20px", xl: "22px" },
  cursorType: "pointer",
  components: {
    Card: Card.extend({
      defaultProps: { radius: "lg", withBorder: false, shadow: undefined, padding: "sm" },
      // Cards are content, so they use a standard material, not Liquid Glass.
      classNames: { root: "material" },
    }),
    Button: Button.extend({ defaultProps: { radius: "xl" } }),
    ActionIcon: ActionIcon.extend({ defaultProps: { radius: "xl" } }),
  },
});

// iOS semantic colours (systemGroupedBackground, label, secondaryLabel, separator, …).
const resolver: CSSVariablesResolver = () => ({
  variables: {},
  light: {
    "--mantine-color-body": "#F2F2F7",
    "--mantine-color-text": "#000000",
    "--mantine-color-dimmed": "rgba(60, 60, 67, 0.6)",
    "--mantine-color-default-border": "rgba(60, 60, 67, 0.29)",
    "--ios-fill": "rgba(120, 120, 128, 0.16)",
    "--ios-separator": "rgba(60, 60, 67, 0.29)",
    "--ios-label2": "rgba(60, 60, 67, 0.6)",
    "--ios-label3": "rgba(60, 60, 67, 0.3)",
    "--ios-red": "#FF3B30",
    // Liquid Glass (control layer)
    "--glass-regular": "rgba(255, 255, 255, 0.42)",
    "--glass-clear": "rgba(255, 255, 255, 0.12)",
    "--glass-rim": "rgba(255, 255, 255, 0.95)",
    "--glass-rim-soft": "rgba(255, 255, 255, 0.4)",
    "--glass-sheen": "rgba(255, 255, 255, 0.5)",
    "--glass-shadow": "0 8px 24px rgba(0, 0, 0, 0.1), 0 1px 2px rgba(0, 0, 0, 0.08)",
    // Standard materials (content layer)
    "--material-thin": "rgba(255, 255, 255, 0.62)",
    "--material-cell": "rgba(255, 255, 255, 0.8)",
    "--sheet-half": "rgba(250, 250, 252, 0.6)",
    "--sheet-full": "rgba(242, 242, 247, 0.94)",
    "--scroll-edge": "rgba(242, 242, 247, 0.75)",
    // Reduce Transparency / Increase Contrast fallbacks
    "--solid-control": "#FFFFFF",
    "--solid-cell": "#FFFFFF",
    "--solid-sheet": "#F2F2F7",
    "--ambient-opacity": "0.6",
    "--ambient-base": "#EEF0F6",
  },
  dark: {
    "--mantine-color-body": "#000000",
    "--mantine-color-text": "#FFFFFF",
    "--mantine-color-dimmed": "rgba(235, 235, 245, 0.6)",
    "--mantine-color-default-border": "rgba(84, 84, 88, 0.65)",
    "--ios-fill": "rgba(120, 120, 128, 0.32)",
    "--ios-separator": "rgba(84, 84, 88, 0.65)",
    "--ios-label2": "rgba(235, 235, 245, 0.6)",
    "--ios-label3": "rgba(235, 235, 245, 0.3)",
    "--ios-red": "#FF453A",
    // Liquid Glass (control layer)
    "--glass-regular": "rgba(40, 40, 44, 0.45)",
    "--glass-clear": "rgba(255, 255, 255, 0.07)",
    "--glass-rim": "rgba(255, 255, 255, 0.45)",
    "--glass-rim-soft": "rgba(255, 255, 255, 0.12)",
    "--glass-sheen": "rgba(255, 255, 255, 0.14)",
    "--glass-shadow": "0 8px 24px rgba(0, 0, 0, 0.4)",
    // Standard materials (content layer)
    "--material-thin": "rgba(28, 28, 30, 0.62)",
    "--material-cell": "rgba(44, 44, 46, 0.72)",
    "--sheet-half": "rgba(28, 28, 30, 0.58)",
    "--sheet-full": "rgba(28, 28, 30, 0.94)",
    "--scroll-edge": "rgba(0, 0, 0, 0.7)",
    // Reduce Transparency / Increase Contrast fallbacks
    "--solid-control": "#2C2C2E",
    "--solid-cell": "#1C1C1E",
    "--solid-sheet": "#1C1C1E",
    "--ambient-opacity": "0.55",
    "--ambient-base": "#000000",
  },
});

export function Providers({ children }: { children: ReactNode }) {
  return (
    <MantineProvider theme={theme} defaultColorScheme="auto" cssVariablesResolver={resolver}>
      <Notifications position="top-center" />
      {children}
    </MantineProvider>
  );
}
