"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Box, Group, Progress, Stack, Text, UnstyledButton } from "@mantine/core";
import {
  IconAdjustmentsHorizontal,
  IconArrowsShuffle,
  IconChevronLeft,
  IconListDetails,
  IconPlayerPauseFilled,
  IconPlayerPlayFilled,
  IconPlayerTrackNextFilled,
  IconPlayerTrackPrevFilled,
  IconRepeat,
  IconRepeatOnce,
  IconSearch,
  IconSpeakerphone,
} from "@tabler/icons-react";
import type { Player, RepeatMode } from "@/lib/types";
import { Artwork } from "./Artwork";
import { VolumeSlider } from "./VolumeSlider";
import { control, mediaSubtitle, mediaTitle, type Zone } from "./heos";

const fmt = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

function useLiveProgress(p: Player) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (p.state !== "play") return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [p.state]);
  const { cur, duration, at } = p.progress;
  const elapsed = p.state === "play" ? Math.min(duration, cur + Math.max(0, now - at)) : cur;
  return { elapsed, duration };
}

const NEXT_REPEAT: Record<RepeatMode, RepeatMode> = { off: "on_all", on_all: "on_one", on_one: "off" };

function Glyph({ onClick, label, size, children, active }: { onClick: () => void; label: string; size: number; children: ReactNode; active?: boolean }) {
  return (
    <UnstyledButton
      className="ios-press"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        display: "grid",
        placeItems: "center",
        background: active ? "var(--ios-fill)" : undefined,
        color: active === false ? "var(--ios-label2)" : undefined,
      }}
    >
      {children}
    </UnstyledButton>
  );
}

/** A group of related toolbar actions sharing one clear-glass capsule. */
function ToolbarGroup({ children }: { children: ReactNode }) {
  return (
    <Group gap={2} wrap="nowrap" p={4} className="glass-clear glass-capsule">
      {children}
    </Group>
  );
}

interface Props {
  zone: Zone;
  onBack: () => void;
  onBrowse: () => void;
  onQueue: () => void;
  onSpeakers: () => void;
  onTogglePlay: () => void;
  onVolume: (level: number) => void;
  onToggleMute: () => void;
  onVolumes: () => void;
  patchPlayer: (pid: number, patch: Partial<Player>) => void;
}

export function NowPlaying(props: Props) {
  const { zone, patchPlayer } = props;
  const leader = zone.leader;
  const media = leader.media;
  const title = mediaTitle(media);
  const playing = leader.state === "play";
  const { elapsed, duration } = useLiveProgress(leader);

  const setMode = (patch: { repeat?: RepeatMode; shuffle?: boolean }) => {
    patchPlayer(leader.pid, patch);
    control({ action: "playMode", pid: leader.pid, ...patch });
  };

  return (
    <Stack gap={0} className="np-scope" style={{ flex: 1, minHeight: 0 }}>
      {/* iOS 26-style floating glass back button */}
      <UnstyledButton
        className="glass-clear glass-circle glass-interactive"
        onClick={props.onBack}
        aria-label="Back to speakers"
        style={{ width: 44, height: 44, flex: "none" }}
      >
        <IconChevronLeft size={24} stroke={2.4} />
      </UnstyledButton>

      {/* Artwork takes whatever height is left, stays square, and shrinks when paused as in Apple Music. */}
      <Box
        my={12}
        style={{ flex: "1 1 0", minHeight: 120, containerType: "size", display: "grid", placeItems: "center" }}
      >
      <Box
        style={{
          width: "min(100cqw, 100cqh, 420px)",
          borderRadius: 12,
          boxShadow: playing ? "0 20px 50px rgba(0,0,0,.35)" : "0 8px 24px rgba(0,0,0,.2)",
          transform: playing ? "scale(1)" : "scale(0.82)",
          transition: "transform 450ms cubic-bezier(.2,1.3,.4,1), box-shadow 450ms ease",
        }}
      >
        <Artwork src={media?.image_url} size="100%" radius="md" />
      </Box>
      </Box>

      <Group justify="space-between" wrap="nowrap" gap="sm" style={{ flex: "none" }}>
        <Box style={{ minWidth: 0 }}>
          <Text fz={20} fw={600} truncate>
            {title || "Not playing"}
          </Text>
          <Text fz={20} c="dimmed" truncate>
            {mediaSubtitle(media) || " "}
          </Text>
        </Box>
      </Group>

      <Box mt={14} style={{ flex: "none", visibility: duration > 0 ? "visible" : "hidden" }}>
        <Progress value={duration ? (elapsed / duration) * 100 : 0} size={6} radius="xl" color="var(--ios-label2)" bg="var(--ios-fill)" />
        <Group justify="space-between" mt={6}>
          <Text fz={12} c="dimmed" fw={500} style={{ fontVariantNumeric: "tabular-nums" }}>
            {fmt(elapsed)}
          </Text>
          <Text fz={12} c="dimmed" fw={500} style={{ fontVariantNumeric: "tabular-nums" }}>
            -{fmt(duration - elapsed)}
          </Text>
        </Group>
      </Box>

      <Group justify="space-evenly" wrap="nowrap" mt={6} style={{ flex: "none" }}>
        <Glyph label="Previous" size={64} onClick={() => control({ action: "previous", pid: leader.pid })}>
          <IconPlayerTrackPrevFilled size={36} />
        </Glyph>
        <Glyph label={playing ? "Pause" : "Play"} size={80} onClick={props.onTogglePlay}>
          {playing ? <IconPlayerPauseFilled size={52} /> : <IconPlayerPlayFilled size={52} />}
        </Glyph>
        <Glyph label="Next" size={64} onClick={() => control({ action: "next", pid: leader.pid })}>
          <IconPlayerTrackNextFilled size={36} />
        </Glyph>
      </Group>

      <Box mt={10} style={{ flex: "none" }}>
        <VolumeSlider value={zone.volume} muted={zone.mute} onChange={props.onVolume} onToggleMute={props.onToggleMute} />
      </Box>

      <Group justify="space-between" wrap="nowrap" mt={16} style={{ flex: "none" }}>
        <ToolbarGroup>
          <Glyph label="Shuffle" size={44} active={leader.shuffle} onClick={() => setMode({ shuffle: !leader.shuffle })}>
            <IconArrowsShuffle size={22} />
          </Glyph>
          <Glyph
            label={leader.repeat === "on_one" ? "Repeat one" : "Repeat"}
            size={44}
            active={leader.repeat !== "off"}
            onClick={() => setMode({ repeat: NEXT_REPEAT[leader.repeat] ?? "off" })}
          >
            {leader.repeat === "on_one" ? <IconRepeatOnce size={22} /> : <IconRepeat size={22} />}
          </Glyph>
        </ToolbarGroup>
        <ToolbarGroup>
          <Glyph label="Browse" size={44} onClick={props.onBrowse}>
            <IconSearch size={22} />
          </Glyph>
          <Glyph label="Queue" size={44} onClick={props.onQueue}>
            <IconListDetails size={22} />
          </Glyph>
        </ToolbarGroup>
        <ToolbarGroup>
          <Glyph label="Play on" size={44} onClick={props.onSpeakers}>
            <IconSpeakerphone size={22} />
          </Glyph>
          {zone.members.length > 1 && (
            <Glyph label="Speaker volumes" size={44} onClick={props.onVolumes}>
              <IconAdjustmentsHorizontal size={22} />
            </Glyph>
          )}
        </ToolbarGroup>
      </Group>

    </Stack>
  );
}
