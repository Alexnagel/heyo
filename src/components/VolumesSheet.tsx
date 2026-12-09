"use client";

import { Text } from "@mantine/core";
import { Sheet } from "./Sheet";
import { VolumeSlider } from "./VolumeSlider";
import type { Zone } from "./heos";

interface Props {
  opened: boolean;
  onClose: () => void;
  zone: Zone;
  onVolume: (level: number) => void;
  onToggleMute: () => void;
  onMemberVolume: (pid: number, level: number) => void;
  onMemberMute: (pid: number, on: boolean) => void;
}

/** Group volume plus a slider per speaker, like the AirPlay device picker. */
export function VolumesSheet({ opened, onClose, zone, onVolume, onToggleMute, onMemberVolume, onMemberMute }: Props) {
  return (
    <Sheet opened={opened} onClose={onClose} detent="half" title="Volume" subtitle={zone.name}>
      <div className="ios-group">
        <div className="ios-row" style={{ display: "block", padding: "12px 16px 6px 20px" }}>
          <Text fz={15} fw={600}>
            All speakers
          </Text>
          <VolumeSlider value={zone.volume} muted={zone.mute} onChange={onVolume} onToggleMute={onToggleMute} />
        </div>
      </div>
      <div className="ios-section-title">Speakers</div>
      <div className="ios-group">
        {zone.members.map((m) => (
          <div key={m.pid} className="ios-row" style={{ display: "block", padding: "10px 16px 4px 20px" }}>
            <Text fz={15}>{m.name}</Text>
            <VolumeSlider
              size="sm"
              value={m.volume}
              muted={m.mute}
              onChange={(v) => onMemberVolume(m.pid, v)}
              onToggleMute={() => onMemberMute(m.pid, !m.mute)}
            />
          </div>
        ))}
      </div>
    </Sheet>
  );
}
