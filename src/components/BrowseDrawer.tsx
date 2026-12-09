"use client";

import { useEffect, useState } from "react";
import { Box, Button, Center, Loader, Text, UnstyledButton } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconChevronLeft, IconChevronRight, IconPlayerPlayFilled, IconPlus } from "@tabler/icons-react";
import type { BrowseItem } from "@/lib/types";
import { Artwork } from "./Artwork";
import { GlassButton, Sheet } from "./Sheet";
import { control, getJson } from "./heos";

interface Level {
  title: string;
  sid?: number;
  cid?: string;
  /** The container this level was opened from, if it can be played as a whole. */
  container?: { item: BrowseItem; sid: number; cid?: string };
}

const isNav = (item: BrowseItem) => item.sid !== undefined && !item.cid && !item.mid;

export function BrowseDrawer({ opened, onClose, pid, zoneName }: { opened: boolean; onClose: () => void; pid: number; zoneName: string }) {
  const [stack, setStack] = useState<Level[]>([{ title: "Browse" }]);
  const level = stack[stack.length - 1];
  // Results are tagged with the level they belong to, so a new level shows the spinner
  // without resetting state inside the effect.
  const [result, setResult] = useState<{ level: Level; items?: BrowseItem[]; error?: string } | null>(null);
  const items = result?.level === level ? (result.items ?? null) : null;
  const error = result?.level === level ? (result.error ?? null) : null;

  useEffect(() => {
    if (!opened) return;
    let cancelled = false;
    const qs = new URLSearchParams();
    if (level.sid !== undefined) qs.set("sid", String(level.sid));
    if (level.cid) qs.set("cid", level.cid);
    getJson<{ items: BrowseItem[] }>(`/api/browse?${qs}`)
      .then((r) => !cancelled && setResult({ level, items: r.items }))
      .catch((e) => !cancelled && setResult({ level, error: e.message }));
    return () => {
      cancelled = true;
    };
  }, [opened, level]);

  const play = async (sid: number, cid: string | undefined, item: BrowseItem, index?: number, mode: "now" | "end" = "now") => {
    const ok = await control({ action: "playItem", pid, sid, cid, item, index, mode });
    if (!ok) return;
    if (mode === "end") notifications.show({ message: `Added “${item.name}” to the queue` });
    else onClose();
  };

  const open = (item: BrowseItem, index: number) => {
    if (isNav(item)) return setStack((s) => [...s, { title: item.name, sid: item.sid }]);
    const sid = level.sid!;
    if (item.container === "yes") {
      return setStack((s) => [
        ...s,
        { title: item.name, sid, cid: item.cid, container: item.playable === "yes" ? { item, sid, cid: level.cid } : undefined },
      ]);
    }
    if (item.playable === "yes") play(sid, level.cid, item, index);
  };

  const back = stack.length > 1 ? stack[stack.length - 2].title : null;

  return (
    <Sheet
      opened={opened}
      onClose={onClose}
      title={level.title}
      subtitle={`Playing on ${zoneName}`}
      left={
        back && (
          <GlassButton
            label={`Back to ${back}`}
            icon={<IconChevronLeft size={22} stroke={2.4} />}
            onClick={() => setStack((s) => s.slice(0, -1))}
          />
        )
      }
    >
      {level.container && (
        <Button
          fullWidth
          mb={16}
          size="md"
          variant="filled"
          leftSection={<IconPlayerPlayFilled size={18} />}
          onClick={() => play(level.container!.sid, level.container!.cid, level.container!.item)}
        >
          Play
        </Button>
      )}
      {error && (
        <Text c="red" ta="center" py="xl">
          {error}
        </Text>
      )}
      {!items && !error && (
        <Center py="xl">
          <Loader size="sm" color="gray" />
        </Center>
      )}
      {items?.length === 0 && (
        <Text c="dimmed" ta="center" py="xl">
          Nothing here
        </Text>
      )}
      {!!items?.length && (
        <div className="ios-group" style={{ ["--sep-inset" as string]: "76px" }}>
          {items.map((item, i) => {
            const navigable = isNav(item) || item.container === "yes";
            const queueable = !isNav(item) && item.playable === "yes" && item.type !== "station";
            return (
              <div key={`${item.cid ?? item.mid ?? item.sid}-${i}`} className="ios-row ios-row-press" style={{ padding: "8px 12px 8px 20px" }}>
                <UnstyledButton onClick={() => open(item, i)} style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 12 }}>
                  <Artwork src={item.image_url} size={44} radius="10px" fit={isNav(item) ? "contain" : "cover"} />
                  <Box style={{ minWidth: 0, flex: 1 }}>
                    <Text fz={17} truncate>
                      {item.name}
                    </Text>
                    {(item.artist || item.album) && (
                      <Text fz={13} c="dimmed" truncate>
                        {[item.artist, item.album].filter(Boolean).join(" · ")}
                      </Text>
                    )}
                  </Box>
                  {navigable && !queueable && <IconChevronRight size={18} stroke={2.4} color="var(--ios-label3)" style={{ flex: "none" }} />}
                </UnstyledButton>
                {queueable && (
                  <UnstyledButton
                    className="ios-press"
                    onClick={() => play(level.sid!, level.cid, item, i, "end")}
                    aria-label="Add to queue"
                    style={{ width: 36, height: 36, display: "grid", placeItems: "center", color: "var(--mantine-primary-color-filled)" }}
                  >
                    <IconPlus size={20} stroke={2.4} />
                  </UnstyledButton>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Sheet>
  );
}
