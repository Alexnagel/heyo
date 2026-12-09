"use client";

import { useMemo, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { Alert, Box, Center, Container, Loader, Paper, Stack, Text, Title } from "@mantine/core";
import { useHash, useWindowScroll } from "@mantine/hooks";
import { IconPlugConnectedX, IconSpeakerphone } from "@tabler/icons-react";
import { Backdrop } from "./Backdrop";
import { BrowseDrawer } from "./BrowseDrawer";
import { NowPlaying } from "./NowPlaying";
import { QueueDrawer } from "./QueueDrawer";
import { SpeakersDrawer } from "./SpeakersDrawer";
import { VolumesSheet } from "./VolumesSheet";
import { ZoneCard, type DragSpeakers, type DropZone } from "./ZoneCard";
import { findZone, getZones, useHeos, useZoneActions } from "./heos";

type Sheet = "browse" | "queue" | "speakers" | "volumes" | null;

export function HeyoApp() {
  const heos = useHeos();
  const { state, online, patchPlayer } = heos;
  const { setVolume, toggleMute, togglePlay, setMemberVolume, setMemberMute, removeFromGroup, addToZone } = useZoneActions(heos);
  const [hash, setHash] = useHash();
  const [sheet, setSheet] = useState<Sheet>(null);

  const zones = useMemo(() => (state ? getZones(state) : []), [state]);
  const zoneId = Number(/zone=(-?\d+)/.exec(hash)?.[1]);
  const zone = Number.isFinite(zoneId) ? findZone(zones, zoneId) : undefined;

  const disconnected = state && (!online || !state.connected);
  const [scroll] = useWindowScroll();
  // Colour for the glass: artwork of what's playing, otherwise of whatever is loaded.
  const playingArt = zones.filter((z) => z.leader.state === "play").map((z) => z.leader.media?.image_url);
  const backdropArt = zone
    ? [zone.leader.media?.image_url]
    : playingArt.some(Boolean)
      ? playingArt
      : zones.map((z) => z.leader.media?.image_url);

  // Press-and-hold on touch so scrolling and sliders still work; small move threshold with a mouse.
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
  );
  const [dragging, setDragging] = useState<DragSpeakers | null>(null);
  const lastDragEnd = useRef(0);
  const onDragStart = (e: DragStartEvent) => {
    setDragging(e.active.data.current as DragSpeakers);
    navigator.vibrate?.(10);
  };
  const onDragEnd = (e: DragEndEvent) => {
    setDragging(null);
    lastDragEnd.current = Date.now();
    const from = e.active.data.current as DragSpeakers | undefined;
    const to = e.over?.data.current as DropZone | undefined;
    if (from && to && to.zone.id !== from.fromZone) addToZone(to.zone, from.pids);
  };

  return (
    <Container
      size={560}
      px="md"
      pt="calc(env(safe-area-inset-top) + var(--mantine-spacing-md))"
      pb={zone ? "calc(env(safe-area-inset-bottom) + 12px)" : "calc(env(safe-area-inset-bottom) + var(--mantine-spacing-xl))"}
      // The player is exactly one screen tall and never scrolls; the list scrolls normally.
      style={zone ? { height: "100dvh", display: "flex", flexDirection: "column", overflow: "hidden" } : undefined}
    >
      <Backdrop images={backdropArt} media={!!zone} />
      {disconnected && (
        <Alert color="red" radius="md" mb="md" mt={4} icon={<IconPlugConnectedX />} title={online ? "Can’t reach HEOS" : "Can’t reach the server"}>
          Reconnecting…
        </Alert>
      )}

      {!state ? (
        <Center h="60vh">
          <Loader />
        </Center>
      ) : zone ? (
        <>
          <NowPlaying
            zone={zone}
            onBack={() => setHash("")}
            onBrowse={() => setSheet("browse")}
            onQueue={() => setSheet("queue")}
            onSpeakers={() => setSheet("speakers")}
            onVolumes={() => setSheet("volumes")}
            onTogglePlay={() => togglePlay(zone)}
            onVolume={(v) => setVolume(zone, v)}
            onToggleMute={() => toggleMute(zone)}
            patchPlayer={patchPlayer}
          />
          <BrowseDrawer opened={sheet === "browse"} onClose={() => setSheet(null)} pid={zone.leader.pid} zoneName={zone.name} />
          <QueueDrawer opened={sheet === "queue"} onClose={() => setSheet(null)} pid={zone.leader.pid} currentQid={zone.leader.media?.qid} />
          <SpeakersDrawer opened={sheet === "speakers"} onClose={() => setSheet(null)} zone={zone} players={Object.values(state.players)} />
          <VolumesSheet
            opened={sheet === "volumes" && zone.members.length > 1}
            onClose={() => setSheet(null)}
            zone={zone}
            onVolume={(v) => setVolume(zone, v)}
            onToggleMute={() => toggleMute(zone)}
            onMemberVolume={setMemberVolume}
            onMemberMute={setMemberMute}
          />
        </>
      ) : (
        <Stack gap={12}>
          {/* No bar background: a scroll edge effect keeps the inline title legible (Liquid Glass guideline). */}
          <div className="scroll-edge" aria-hidden style={{ opacity: scroll.y > 2 ? 1 : 0 }} />
          <div className="nav-title" aria-hidden style={{ opacity: scroll.y > 44 ? 1 : 0 }}>
            Speakers
          </div>
          <Box px={4} pt={8} pb={4}>
            <Title order={1} fz={34} fw={700} lh={1.2} style={{ letterSpacing: "0.01em" }}>
              Speakers
            </Title>
            <Text fz={15} c="dimmed">
              {disconnected ? "Offline" : `${Object.keys(state.players).length} speakers · ${zones.length} ${zones.length === 1 ? "room" : "rooms"}`}
            </Text>
          </Box>
          <DndContext
            sensors={sensors}
            collisionDetection={collision}
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
            onDragCancel={() => setDragging(null)}
          >
          {zones.map((z) => (
            <ZoneCard
              key={z.id}
              zone={z}
              onOpen={() => {
                // A drag ends with a click on the handle; don't treat that as opening the zone.
                if (Date.now() - lastDragEnd.current > 300) setHash(`zone=${z.id}`);
              }}
              onTogglePlay={() => togglePlay(z)}
              onVolume={(v) => setVolume(z, v)}
              onToggleMute={() => toggleMute(z)}
              onMemberVolume={setMemberVolume}
              onMemberMute={setMemberMute}
              onRemoveMember={(pid) => removeFromGroup(z, pid)}
            />
          ))}
            <DragOverlay dropAnimation={null}>
              {dragging && (
                <Paper className="glass glass-capsule" px={18} py={10} style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <IconSpeakerphone size={18} />
                  <Text fw={600} fz={15}>
                    {dragging.label}
                  </Text>
                </Paper>
              )}
            </DragOverlay>
          </DndContext>
          <Text className="ios-footnote" ta="center">
            Hold a speaker and drag it onto another to group them.
          </Text>
        </Stack>
      )}
    </Container>
  );
}

// Use the finger position when it is over a card, otherwise the closest overlap.
const collision: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  return hits.length ? hits : rectIntersection(args);
};
