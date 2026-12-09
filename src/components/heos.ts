"use client";

import { useCallback, useEffect, useState } from "react";
import { notifications } from "@mantine/notifications";
import type { ControlAction, HeosGroup, Media, Player, SystemState } from "@/lib/types";

export async function control(a: ControlAction): Promise<boolean> {
  try {
    const r = await fetch("/api/control", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(a),
    });
    if (!r.ok) {
      const { error } = await r.json().catch(() => ({ error: r.statusText }));
      notifications.show({ color: "red", title: "HEOS", message: error });
      return false;
    }
    return true;
  } catch (e) {
    notifications.show({ color: "red", title: "Network", message: (e as Error).message });
    return false;
  }
}

export async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url);
  const data = await r.json();
  if (!r.ok) throw new Error(data.error || r.statusText);
  return data as T;
}

/** Live HEOS state over SSE, with helpers for optimistic updates. */
export function useHeos() {
  const [state, setState] = useState<SystemState | null>(null);
  const [online, setOnline] = useState(false);
  const [gen, setGen] = useState(0);

  useEffect(() => {
    const es = new EventSource("/api/events");
    es.onopen = () => setOnline(true);
    es.onerror = () => setOnline(false);
    es.addEventListener("state", (e) => setState(JSON.parse(e.data)));
    es.addEventListener("progress", (e) => {
      const d = JSON.parse(e.data) as { pid: number; cur: number; duration: number };
      setState((s) => {
        const p = s?.players[d.pid];
        if (!s || !p) return s;
        return {
          ...s,
          players: { ...s.players, [d.pid]: { ...p, progress: { cur: d.cur, duration: d.duration, at: Date.now() } } },
        };
      });
    });
    es.addEventListener("queue", (e) => window.dispatchEvent(new CustomEvent("heos-queue", { detail: JSON.parse(e.data) })));
    es.addEventListener("toast", (e) => notifications.show({ color: "red", message: JSON.parse(e.data).message }));

    // iOS drops the stream when the app is backgrounded; reopen it on return.
    const onVisible = () => {
      if (document.visibilityState === "visible" && es.readyState === EventSource.CLOSED) setGen((g) => g + 1);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      es.close();
    };
  }, [gen]);

  const patchPlayer = useCallback((pid: number, patch: Partial<Player>) => {
    setState((s) => (s?.players[pid] ? { ...s, players: { ...s.players, [pid]: { ...s.players[pid], ...patch } } } : s));
  }, []);
  const patchGroup = useCallback((gid: number, patch: Partial<HeosGroup>) => {
    setState((s) => (s?.groups[gid] ? { ...s, groups: { ...s.groups, [gid]: { ...s.groups[gid], ...patch } } } : s));
  }, []);

  return { state, online, patchPlayer, patchGroup };
}

export interface Zone {
  id: number;
  leader: Player;
  members: Player[];
  group: HeosGroup | null;
  name: string;
  volume: number;
  mute: boolean;
}

/** A zone is a group, or a speaker that isn't in one. Transport goes to the leader. */
export function getZones(s: SystemState): Zone[] {
  const zones: Zone[] = [];
  const grouped = new Set<number>();
  for (const g of Object.values(s.groups)) {
    const members = g.members.map((pid) => s.players[pid]).filter(Boolean);
    if (!members.length) continue;
    members.forEach((m) => grouped.add(m.pid));
    zones.push({
      id: g.gid,
      leader: members[0],
      members,
      group: g,
      name: members.length > 1 ? `${members[0].name} + ${members.length - 1}` : members[0].name,
      volume: g.volume,
      mute: g.mute,
    });
  }
  for (const p of Object.values(s.players)) {
    if (!grouped.has(p.pid)) {
      zones.push({ id: p.pid, leader: p, members: [p], group: null, name: p.name, volume: p.volume, mute: p.mute });
    }
  }
  return zones.sort((a, b) => a.name.localeCompare(b.name));
}

export function findZone(zones: Zone[], id: number) {
  return zones.find((z) => z.id === id) ?? zones.find((z) => z.members.some((m) => m.pid === id));
}

export function mediaTitle(m: Media | null | undefined) {
  return m?.song || m?.station || "";
}

export function mediaSubtitle(m: Media | null | undefined) {
  return [m?.artist, m?.album].filter(Boolean).join(" · ");
}

/** Set zone volume / mute, with the right group-or-player target and an optimistic update. */
export function useZoneActions(heos: ReturnType<typeof useHeos>) {
  const { patchPlayer, patchGroup } = heos;
  const setVolume = useCallback(
    (zone: Zone, level: number) => {
      if (zone.group) {
        patchGroup(zone.group.gid, { volume: level });
        control({ action: "volume", gid: zone.group.gid, level });
      } else {
        patchPlayer(zone.leader.pid, { volume: level });
        control({ action: "volume", pid: zone.leader.pid, level });
      }
    },
    [patchGroup, patchPlayer],
  );
  const toggleMute = useCallback(
    (zone: Zone) => {
      const on = !zone.mute;
      if (zone.group) {
        patchGroup(zone.group.gid, { mute: on });
        control({ action: "mute", gid: zone.group.gid, on });
      } else {
        patchPlayer(zone.leader.pid, { mute: on });
        control({ action: "mute", pid: zone.leader.pid, on });
      }
    },
    [patchGroup, patchPlayer],
  );
  const togglePlay = useCallback(
    (zone: Zone) => {
      const next = zone.leader.state === "play" ? "pause" : "play";
      zone.members.forEach((m) => patchPlayer(m.pid, { state: next }));
      control({ action: next, pid: zone.leader.pid });
    },
    [patchPlayer],
  );
  const setMemberVolume = useCallback(
    (pid: number, level: number) => {
      patchPlayer(pid, { volume: level });
      control({ action: "volume", pid, level });
    },
    [patchPlayer],
  );
  const setMemberMute = useCallback(
    (pid: number, on: boolean) => {
      patchPlayer(pid, { mute: on });
      control({ action: "mute", pid, on });
    },
    [patchPlayer],
  );
  /** Drop one speaker from a group. Leader stays first; a leader-only list ungroups. */
  const removeFromGroup = useCallback(
    (zone: Zone, pid: number) =>
      control({ action: "group", pids: zone.members.filter((m) => m.pid !== pid).map((m) => m.pid) }),
    [],
  );
  /** Add speakers to a zone; its leader stays the leader. */
  const addToZone = useCallback(
    (zone: Zone, pids: number[]) => {
      const current = zone.members.map((m) => m.pid);
      const added = pids.filter((p) => !current.includes(p));
      if (!added.length) return Promise.resolve(true);
      return control({ action: "group", pids: [...current, ...added] });
    },
    [],
  );
  return { setVolume, toggleMute, togglePlay, setMemberVolume, setMemberMute, removeFromGroup, addToZone };
}
