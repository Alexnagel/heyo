"use client";

import { useCallback, useEffect, useState } from "react";
import { Box, Center, Loader, Text, UnstyledButton } from "@mantine/core";
import { IconMinus, IconPlayerPlayFilled } from "@tabler/icons-react";
import type { QueueItem } from "@/lib/types";
import { Artwork } from "./Artwork";
import { GlassButton, Sheet } from "./Sheet";
import { control, getJson } from "./heos";

export function QueueDrawer({ opened, onClose, pid, currentQid }: { opened: boolean; onClose: () => void; pid: number; currentQid?: number }) {
  const [items, setItems] = useState<QueueItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  // Start fresh each time the sheet opens (adjusting state during render, not in an effect).
  const [wasOpened, setWasOpened] = useState(opened);
  if (opened !== wasOpened) {
    setWasOpened(opened);
    if (opened) {
      setItems(null);
      setEditing(false);
    }
  }

  const load = useCallback(() => {
    getJson<{ items: QueueItem[] }>(`/api/queue?pid=${pid}`)
      .then((r) => {
        setItems(r.items);
        setError(null);
      })
      .catch((e) => setError(e.message));
  }, [pid]);

  useEffect(() => {
    if (!opened) return;
    load();
    const onChange = (e: Event) => {
      if ((e as CustomEvent<{ pid: number }>).detail.pid === pid) load();
    };
    window.addEventListener("heos-queue", onChange);
    return () => window.removeEventListener("heos-queue", onChange);
  }, [opened, pid, load]);

  return (
    <Sheet
      opened={opened}
      onClose={onClose}
      title="Up Next"
      left={
        !!items?.length && (
          <GlassButton
            label={editing ? "Done editing" : "Edit queue"}
            text={editing ? "Done" : "Edit"}
            onClick={() => setEditing((e) => !e)}
          />
        )
      }
    >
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
          The queue is empty
        </Text>
      )}
      {!!items?.length && (
        <>
          <div className="ios-group" style={{ ["--sep-inset" as string]: editing ? "110px" : "76px" }}>
            {items.map((q) => {
              const current = q.qid === currentQid;
              return (
                <div key={q.qid} className="ios-row ios-row-press" style={{ padding: "8px 20px" }}>
                  {editing && (
                    <UnstyledButton
                      className="ios-press"
                      onClick={() => control({ action: "removeFromQueue", pid, qid: q.qid })}
                      aria-label={`Remove ${q.song}`}
                      style={{ width: 22, height: 22, borderRadius: 11, background: "var(--ios-red)", color: "#fff", display: "grid", placeItems: "center", flex: "none" }}
                    >
                      <IconMinus size={14} stroke={3.5} />
                    </UnstyledButton>
                  )}
                  <UnstyledButton
                    disabled={editing}
                    onClick={() => control({ action: "playQueue", pid, qid: q.qid })}
                    style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 12 }}
                  >
                    <Artwork src={q.image_url} size={44} radius="10px" />
                    <Box style={{ minWidth: 0, flex: 1 }}>
                      <Text fz={17} fw={current ? 600 : 400} truncate>
                        {q.song}
                      </Text>
                      <Text fz={13} c="dimmed" truncate>
                        {q.artist}
                      </Text>
                    </Box>
                    {current && <IconPlayerPlayFilled size={14} color="var(--mantine-primary-color-filled)" style={{ flex: "none" }} />}
                  </UnstyledButton>
                </div>
              );
            })}
          </div>
          <div className="ios-group" style={{ marginTop: 24 }}>
            <UnstyledButton className="ios-row" onClick={() => control({ action: "clearQueue", pid })} style={{ justifyContent: "center", color: "var(--ios-red)", fontSize: 17 }}>
              Clear Queue
            </UnstyledButton>
          </div>
        </>
      )}
    </Sheet>
  );
}
