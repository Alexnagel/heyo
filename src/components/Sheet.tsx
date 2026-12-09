"use client";

import type { ReactNode } from "react";
import { Box, Drawer, Text, UnstyledButton } from "@mantine/core";
import { IconX } from "@tabler/icons-react";

interface GlassButtonProps {
  onClick: () => void;
  /** Accessibility label; always required, also for text buttons. */
  label: string;
  /** An icon makes a 44pt glass circle; text makes a glass capsule. Don't mix the two. */
  icon?: ReactNode;
  text?: string;
  /** Tinted glass, reserved for the primary action (e.g. confirm). */
  prominent?: boolean;
  disabled?: boolean;
}

/** Liquid Glass bar button, like the close / confirm buttons in iOS 26 sheets. */
export function GlassButton({ onClick, label, icon, text, prominent, disabled }: GlassButtonProps) {
  return (
    <UnstyledButton
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={`glass glass-interactive ${icon ? "glass-circle" : "glass-capsule"} ${prominent ? "glass-prominent" : ""}`}
      style={{
        height: 44,
        minWidth: 44,
        padding: icon ? 0 : "0 18px",
        fontSize: 17,
        fontWeight: 600,
        whiteSpace: "nowrap",
      }}
    >
      {icon ?? text}
    </UnstyledButton>
  );
}

interface SheetProps {
  opened: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  left?: ReactNode;
  right?: ReactNode;
  /** "half": floats inset from the display edges; "full": edge to edge and more opaque. */
  detent?: "half" | "full";
  children: ReactNode;
}

/** iOS 26 sheet: Liquid Glass surface, larger concentric corners, glass bar buttons. */
export function Sheet({ opened, onClose, title, subtitle, left, right, detent = "full", children }: SheetProps) {
  const half = detent === "half";
  return (
    <Drawer
      opened={opened}
      onClose={onClose}
      position="bottom"
      size={half ? "auto" : "94%"}
      offset={half ? 8 : 0}
      withCloseButton={false}
      radius={0}
      overlayProps={{ backgroundOpacity: half ? 0.2 : 0.35 }}
      classNames={{ content: half ? "sheet-half" : "sheet-full" }}
      styles={{
        // Half sheets hug their content; Mantine's size="auto" doesn't resolve, so set height directly.
        content: {
          width: "calc(100% - 2 * var(--drawer-offset))",
          maxWidth: 600,
          margin: "0 auto var(--drawer-offset)",
          ...(half ? { height: "auto", flex: "0 0 auto" } : {}),
        },
        header: { background: "transparent", padding: "8px 12px 4px", display: "block", minHeight: 0 },
        title: { width: "100%" },
        body: { padding: half ? "8px 16px 20px" : "8px 16px calc(env(safe-area-inset-bottom) + 24px)" },
      }}
      title={
        <>
          <Box mx="auto" mb={4} w={36} h={5} style={{ borderRadius: 3, background: "var(--ios-label3)" }} />
          <Box style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", alignItems: "center", gap: 8, minHeight: 52 }}>
            <Box style={{ justifySelf: "start" }}>{left}</Box>
            <Box ta="center" style={{ minWidth: 0, maxWidth: "55vw" }}>
              <Text fw={600} fz={17} truncate>
                {title}
              </Text>
              {subtitle && (
                <Text fz={13} c="dimmed" truncate>
                  {subtitle}
                </Text>
              )}
            </Box>
            <Box style={{ justifySelf: "end" }}>
              {right ?? <GlassButton label="Close" icon={<IconX size={20} stroke={2.4} />} onClick={onClose} />}
            </Box>
          </Box>
        </>
      }
    >
      {children}
    </Drawer>
  );
}
