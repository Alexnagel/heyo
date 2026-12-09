"use client";

import { useState } from "react";
import { Box, Text, UnstyledButton } from "@mantine/core";
import { IconCheck, IconX } from "@tabler/icons-react";
import type { Player } from "@/lib/types";
import { GlassButton, Sheet } from "./Sheet";
import { control, type Zone } from "./heos";

/** Pick which speakers play along with this zone's leader — an iOS checkmark list. */
export function SpeakersDrawer({ opened, onClose, zone, players }: { opened: boolean; onClose: () => void; zone: Zone; players: Player[] }) {
  const leader = zone.leader.pid;
  const [selected, setSelected] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);

  // Seed the selection from the current group each time the sheet opens.
  const [wasOpened, setWasOpened] = useState(false);
  if (opened !== wasOpened) {
    setWasOpened(opened);
    if (opened) setSelected(zone.members.map((m) => m.pid));
  }

  const save = async () => {
    setSaving(true);
    const ok = await control({ action: "group", pids: [leader, ...selected.filter((p) => p !== leader)] });
    setSaving(false);
    if (ok) onClose();
  };

  const sorted = [...players].sort((a, b) => (a.pid === leader ? -1 : b.pid === leader ? 1 : a.name.localeCompare(b.name)));

  return (
    <Sheet
      opened={opened}
      onClose={onClose}
      detent="half"
      title="Play On"
      left={<GlassButton label="Cancel" icon={<IconX size={20} stroke={2.4} />} onClick={onClose} />}
      right={
        // Confirm is the primary action, so it alone gets tinted (prominent) glass.
        <GlassButton label="Done" prominent disabled={saving} icon={<IconCheck size={22} stroke={2.6} />} onClick={save} />
      }
    >
      <div className="ios-group">
        {sorted.map((p) => {
          const isLeader = p.pid === leader;
          const on = selected.includes(p.pid);
          return (
            <UnstyledButton
              key={p.pid}
              className="ios-row"
              disabled={isLeader}
              onClick={() => setSelected((s) => (on ? s.filter((x) => x !== p.pid) : [...s, p.pid]))}
            >
              <Box style={{ flex: 1, minWidth: 0 }}>
                <Text fz={17} truncate>
                  {p.name}
                </Text>
                <Text fz={13} c="dimmed" truncate>
                  {isLeader ? "Leader" : p.model}
                </Text>
              </Box>
              {on && <IconCheck size={22} stroke={2.6} color="var(--mantine-primary-color-filled)" style={{ flex: "none" }} />}
            </UnstyledButton>
          );
        })}
      </div>
      <div className="ios-footnote">The first speaker leads the group; the others play in sync with it.</div>
    </Sheet>
  );
}
