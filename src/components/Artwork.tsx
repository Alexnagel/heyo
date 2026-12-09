"use client";

import { useState } from "react";
import { Center } from "@mantine/core";
import { IconMusic } from "@tabler/icons-react";

/** Square artwork tile. `fit="contain"` suits logos (e.g. music service icons) that shouldn't be cropped. */
export function Artwork({
  src,
  size,
  radius = "md",
  fit = "cover",
}: {
  src?: string;
  size: number | string;
  radius?: string | number;
  fit?: "cover" | "contain";
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const show = src && failed !== src;
  return (
    <Center
      w={size}
      h={size}
      bg="var(--ios-fill)"
      style={{
        borderRadius: `var(--mantine-radius-${radius}, ${radius})`,
        overflow: "hidden",
        flex: "none",
        aspectRatio: "1",
      }}
    >
      {show ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" draggable={false} onError={() => setFailed(src)} style={{ width: "100%", height: "100%", objectFit: fit, padding: fit === "contain" ? "12%" : 0, pointerEvents: "none" }} />
      ) : (
        <IconMusic size={typeof size === "number" ? Math.max(18, size * 0.4) : 64} color="var(--mantine-color-dimmed)" />
      )}
    </Center>
  );
}
