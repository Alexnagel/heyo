"use client";

import { useEffect, useRef, useState } from "react";
import { Group, Slider, Text, UnstyledButton } from "@mantine/core";
import { IconVolume2, IconVolumeOff } from "@tabler/icons-react";

interface Props {
  value: number;
  muted: boolean;
  onChange: (level: number) => void;
  onToggleMute: () => void;
  size?: "sm" | "md";
}

/**
 * iOS Control Center–style volume: mute toggle, thin track, big white thumb, and the level as a number. Keeps its own value while dragging and throttles updates.
 */
export function VolumeSlider({ value, muted, onChange, onToggleMute, size = "md" }: Props) {
  const [local, setLocal] = useState(value);
  const dragging = useRef(false);
  const lastSent = useRef(0);
  const trailing = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!dragging.current) setLocal(value);
  }, [value]);

  const send = (v: number) => {
    const now = Date.now();
    if (trailing.current) clearTimeout(trailing.current);
    if (now - lastSent.current > 150) {
      lastSent.current = now;
      onChange(v);
    } else {
      trailing.current = setTimeout(() => {
        lastSent.current = Date.now();
        onChange(v);
      }, 150);
    }
  };

  const iconSize = size === "sm" ? 18 : 20;
  const dim = "var(--ios-label2)";

  return (
    <Group gap={10} wrap="nowrap" mih={size === "sm" ? 36 : 44}>
      <UnstyledButton
        className="ios-press"
        onClick={onToggleMute}
        aria-label={muted ? "Unmute" : "Mute"}
        style={{ display: "grid", placeItems: "center", width: 28, height: 36, color: muted ? "var(--ios-red)" : dim }}
      >
        {muted ? <IconVolumeOff size={iconSize} /> : <IconVolume2 size={iconSize} />}
      </UnstyledButton>
      <Slider
        flex={1}
        value={local}
        min={0}
        max={100}
        size={6}
        thumbSize={size === "sm" ? 24 : 28}
        color={muted ? "gray" : undefined}
        label={null}
        onChange={(v) => {
          dragging.current = true;
          setLocal(v);
          send(v);
        }}
        onChangeEnd={(v) => {
          dragging.current = false;
          if (trailing.current) clearTimeout(trailing.current);
          lastSent.current = Date.now();
          onChange(v);
        }}
        aria-label="Volume"
      />
      <Text
        aria-hidden
        size={size === "sm" ? "sm" : "md"}
        fw={500}
        ta="right"
        style={{ flex: "none", width: "3ch", fontVariantNumeric: "tabular-nums", color: muted ? "var(--ios-label3)" : dim }}
      >
        {Math.round(local)}
      </Text>
    </Group>
  );
}
