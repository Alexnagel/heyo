"use client";

import { useState, type CSSProperties } from "react";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import { Box, Card, Collapse, Group, Stack, Text, UnstyledButton } from "@mantine/core";
import { IconChevronDown, IconMinus, IconPlayerPauseFilled, IconPlayerPlayFilled } from "@tabler/icons-react";
import type { Player } from "@/lib/types";
import { Artwork } from "./Artwork";
import { VolumeSlider } from "./VolumeSlider";
import { mediaTitle, type Zone } from "./heos";

/** What's being dragged: one or more speakers, and the zone they came from. */
export interface DragSpeakers {
  pids: number[];
  label: string;
  fromZone: number;
}
/** What it's dropped on. */
export interface DropZone {
  zone: Zone;
}

// Long-press activators: stop iOS from selecting text or showing the callout menu.
const holdStyle: CSSProperties = { WebkitUserSelect: "none", userSelect: "none", WebkitTouchCallout: "none", touchAction: "manipulation" };

interface Props {
  zone: Zone;
  onOpen: () => void;
  onTogglePlay: () => void;
  onVolume: (level: number) => void;
  onToggleMute: () => void;
  onMemberVolume: (pid: number, level: number) => void;
  onMemberMute: (pid: number, on: boolean) => void;
  onRemoveMember: (pid: number) => void;
}

export function ZoneCard({ zone, onOpen, onTogglePlay, onVolume, onToggleMute, onMemberVolume, onMemberMute, onRemoveMember }: Props) {
  const [expanded, setExpanded] = useState(false);
  const media = zone.leader.media;
  const title = mediaTitle(media);
  const playing = zone.leader.state === "play";
  const isGroup = zone.members.length > 1;

  const { setNodeRef: dropRef, isOver, active } = useDroppable({ id: `zone-${zone.id}`, data: { zone } satisfies DropZone });
  const { setNodeRef: dragRef, listeners, attributes, isDragging } = useDraggable({
    id: `drag-zone-${zone.id}`,
    data: { pids: zone.members.map((m) => m.pid), label: zone.name, fromZone: zone.id } satisfies DragSpeakers,
  });
  const dropping = isOver && (active?.data.current as DragSpeakers | undefined)?.fromZone !== zone.id;

  return (
    <Card
      ref={dropRef}
      p={0}
      style={{
        opacity: isDragging ? 0.4 : 1,
        boxShadow: dropping ? "0 0 0 2px var(--mantine-primary-color-filled)" : undefined,
        transform: dropping ? "scale(1.015)" : undefined,
        transition: "box-shadow 120ms, transform 160ms",
      }}
    >
      <Group wrap="nowrap" gap={4} pl={12} pr={6} pt={12}>
        <UnstyledButton
          ref={dragRef}
          {...listeners}
          {...attributes}
          onClick={onOpen}
          className="ios-press"
          style={{ flex: 1, minWidth: 0, ...holdStyle }}
        >
          <Group wrap="nowrap" gap={12}>
            <Artwork src={media?.image_url} size={56} radius="14px" />
            <Stack gap={1} style={{ minWidth: 0 }}>
              <Text fz={17} fw={600} truncate>
                {zone.name}
              </Text>
              <Text fz={15} c="dimmed" truncate>
                {dropping
                  ? `Add to ${zone.leader.name}`
                  : title
                    ? `${title}${media?.artist ? ` · ${media.artist}` : ""}`
                    : "Not playing"}
              </Text>
            </Stack>
          </Group>
        </UnstyledButton>
        <UnstyledButton
          className="ios-press"
          onClick={onTogglePlay}
          aria-label={playing ? "Pause" : "Play"}
          style={{ width: 44, height: 44, display: "grid", placeItems: "center", flex: "none" }}
        >
          {playing ? <IconPlayerPauseFilled size={28} /> : <IconPlayerPlayFilled size={28} />}
        </UnstyledButton>
      </Group>

      <Group wrap="nowrap" gap={0} pl={8} pr={isGroup ? 4 : 12} pb={4} pt={2}>
        <Box style={{ flex: 1, minWidth: 0 }}>
          <VolumeSlider value={zone.volume} muted={zone.mute} onChange={onVolume} onToggleMute={onToggleMute} size="sm" />
        </Box>
        {isGroup && (
          <UnstyledButton
            className="ios-press"
            onClick={() => setExpanded((e) => !e)}
            aria-label={expanded ? "Hide speakers" : "Show speakers"}
            aria-expanded={expanded}
            style={{ width: 36, height: 36, display: "grid", placeItems: "center", color: "var(--ios-label3)" }}
          >
            <IconChevronDown
              size={20}
              stroke={2.4}
              style={{ transition: "transform 200ms ease", transform: expanded ? "rotate(180deg)" : undefined }}
            />
          </UnstyledButton>
        )}
      </Group>

      {isGroup && (
        <Collapse expanded={expanded}>
          <Box style={{ borderTop: "0.5px solid var(--ios-separator)", ["--sep-inset" as string]: "48px" }}>
            {zone.members.map((m) => (
              <MemberRow
                key={m.pid}
                member={m}
                zone={zone}
                onVolume={(v) => onMemberVolume(m.pid, v)}
                onToggleMute={() => onMemberMute(m.pid, !m.mute)}
                onRemove={() => onRemoveMember(m.pid)}
              />
            ))}
          </Box>
        </Collapse>
      )}
    </Card>
  );
}

function MemberRow({
  member: m,
  zone,
  onVolume,
  onToggleMute,
  onRemove,
}: {
  member: Player;
  zone: Zone;
  onVolume: (v: number) => void;
  onToggleMute: () => void;
  onRemove: () => void;
}) {
  const isLeader = m.pid === zone.leader.pid;
  // The leader holds the group together, so only other members can be dragged out.
  const { setNodeRef: dragRef, listeners, attributes, isDragging } = useDraggable({
    id: `drag-member-${m.pid}`,
    disabled: isLeader,
    data: { pids: [m.pid], label: m.name, fromZone: zone.id } satisfies DragSpeakers,
  });
  return (
    <div className="ios-row" style={{ opacity: isDragging ? 0.4 : 1, padding: "6px 12px 2px", alignItems: "flex-start" }}>
      {/* iOS edit-mode delete control */}
      <Box w={24} pt={2} style={{ flex: "none" }}>
        {!isLeader && (
          <UnstyledButton
            className="ios-press"
            onClick={onRemove}
            aria-label={`Remove ${m.name} from group`}
            style={{
              width: 22,
              height: 22,
              borderRadius: 11,
              background: "var(--ios-red)",
              color: "#fff",
              display: "grid",
              placeItems: "center",
            }}
          >
            <IconMinus size={14} stroke={3.5} />
          </UnstyledButton>
        )}
      </Box>
      <Box style={{ flex: 1, minWidth: 0 }}>
        <Text
          ref={dragRef}
          {...listeners}
          {...attributes}
          fz={15}
          truncate
          pt={2}
          style={{ cursor: isLeader ? undefined : "grab", ...holdStyle }}
        >
          {m.name}
          {isLeader && (
            <Text span fz={13} c="dimmed" ml={6}>
              Leader
            </Text>
          )}
        </Text>
        <VolumeSlider size="sm" value={m.volume} muted={m.mute} onChange={onVolume} onToggleMute={onToggleMute} />
      </Box>
    </div>
  );
}
