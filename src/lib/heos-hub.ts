import "server-only";
import { EventEmitter } from "node:events";
import { HeosClient, type Message } from "./heos-client";
import type { BrowseItem, ControlAction, HeosGroup, Player, QueueItem, SystemState } from "./types";

/**
 * One long-lived HEOS connection per server process. Keeps a live model of the
 * system from change events and emits "state" / "progress" / "queue" / "toast"
 * for the SSE route to forward to browsers.
 */
class HeosHub extends EventEmitter {
  heos: HeosClient;
  state: SystemState = { connected: false, host: null, players: {}, groups: {} };
  private stateTimer: NodeJS.Timeout | null = null;
  private refreshing: Promise<void> | null = null;
  private refreshAgain = false;

  constructor(hosts: string[]) {
    super();
    this.setMaxListeners(100);
    this.heos = new HeosClient(hosts);
    this.heos.on("connected", (host: string) => {
      this.state.connected = true;
      this.state.host = host;
      this.pushState();
      this.refreshAll();
    });
    this.heos.on("disconnected", () => {
      this.state.connected = false;
      this.pushState();
    });
    this.heos.on("event", (name: string, m: Message) => this.onEvent(name, m));
    this.heos.run();
  }

  private pushState() {
    if (this.stateTimer) return;
    this.stateTimer = setTimeout(() => {
      this.stateTimer = null;
      this.emit("state", this.state);
    }, 40);
  }

  private async refreshPlayer(pid: number | string) {
    const p = this.state.players[pid];
    if (!p) return;
    const send = this.heos.send.bind(this.heos);
    const [ps, np, vol, mute, mode] = await Promise.allSettled([
      send("player/get_play_state", { pid }),
      send<Player["media"]>("player/get_now_playing_media", { pid }),
      send("player/get_volume", { pid }),
      send("player/get_mute", { pid }),
      send("player/get_play_mode", { pid }),
    ]);
    if (ps.status === "fulfilled") p.state = ps.value.message.state as Player["state"];
    if (np.status === "fulfilled") p.media = np.value.payload ?? null;
    if (vol.status === "fulfilled") p.volume = Number(vol.value.message.level);
    if (mute.status === "fulfilled") p.mute = mute.value.message.state === "on";
    if (mode.status === "fulfilled") {
      p.repeat = mode.value.message.repeat as Player["repeat"];
      p.shuffle = mode.value.message.shuffle === "on";
    }
    this.pushState();
  }

  private async refreshGroup(gid: number | string) {
    const g = this.state.groups[gid];
    if (!g) return;
    const [vol, mute] = await Promise.allSettled([
      this.heos.send("group/get_volume", { gid }),
      this.heos.send("group/get_mute", { gid }),
    ]);
    if (vol.status === "fulfilled") g.volume = Number(vol.value.message.level);
    if (mute.status === "fulfilled") g.mute = mute.value.message.state === "on";
    this.pushState();
  }

  private async refreshTopology() {
    type RawPlayer = { pid: number; name: string; model: string; ip: string; network: string; gid?: number };
    type RawGroup = { gid: number; name: string; players: { pid: number; role: string }[] };
    const [pr, gr] = await Promise.all([
      this.heos.send<RawPlayer[]>("player/get_players"),
      this.heos.send<RawGroup[]>("group/get_groups"),
    ]);
    const players: Record<string, Player> = {};
    for (const pl of pr.payload ?? []) {
      const prev: Partial<Player> = this.state.players[pl.pid] ?? {
        state: "stop",
        volume: 0,
        mute: false,
        repeat: "off",
        shuffle: false,
        media: null,
        progress: { cur: 0, duration: 0, at: Date.now() },
      };
      players[pl.pid] = {
        ...(prev as Player),
        pid: pl.pid,
        name: pl.name,
        model: pl.model,
        ip: pl.ip,
        network: pl.network,
        gid: pl.gid ?? null,
      };
    }
    this.state.players = players;
    // Remember every speaker so we can fail over if the current one drops off.
    this.heos.addHosts((pr.payload ?? []).map((p) => p.ip));

    const groups: Record<string, HeosGroup> = {};
    for (const g of gr.payload ?? []) {
      const leader = g.players.find((p) => p.role === "leader")?.pid ?? g.gid;
      groups[g.gid] = {
        ...(this.state.groups[g.gid] ?? { volume: 0, mute: false }),
        gid: g.gid,
        name: g.name,
        leader,
        members: [leader, ...g.players.filter((p) => p.pid !== leader).map((p) => p.pid)],
      };
    }
    this.state.groups = groups;
    this.pushState();
  }

  refreshAll(): Promise<void> {
    if (this.refreshing) {
      this.refreshAgain = true;
      return this.refreshing;
    }
    this.refreshing = (async () => {
      do {
        this.refreshAgain = false;
        try {
          await this.refreshTopology();
          await Promise.all([
            ...Object.keys(this.state.players).map((pid) => this.refreshPlayer(pid)),
            ...Object.keys(this.state.groups).map((gid) => this.refreshGroup(gid)),
          ]);
        } catch (e) {
          console.error("[heos] refresh failed:", (e as Error).message);
        }
      } while (this.refreshAgain);
      this.refreshing = null;
    })();
    return this.refreshing;
  }

  private onEvent(name: string, m: Message) {
    const p = m.pid !== undefined ? this.state.players[m.pid] : undefined;
    switch (name) {
      case "players_changed":
      case "groups_changed":
        this.refreshAll();
        break;
      case "player_state_changed":
        if (p) {
          p.state = m.state as Player["state"];
          this.pushState();
        }
        break;
      case "player_now_playing_changed":
        if (p) this.refreshPlayer(p.pid);
        break;
      case "player_now_playing_progress":
        if (p) {
          p.progress = { cur: Number(m.cur_pos) || 0, duration: Number(m.duration) || 0, at: Date.now() };
          this.emit("progress", { pid: p.pid, ...p.progress });
        }
        break;
      case "player_volume_changed":
        if (p) {
          p.volume = Number(m.level);
          p.mute = m.mute === "on";
          this.pushState();
        }
        break;
      case "group_volume_changed": {
        const g = this.state.groups[m.gid];
        if (g) {
          g.volume = Number(m.level);
          g.mute = m.mute === "on";
          this.pushState();
        }
        break;
      }
      case "repeat_mode_changed":
        if (p) {
          p.repeat = m.repeat as Player["repeat"];
          this.pushState();
        }
        break;
      case "shuffle_mode_changed":
        if (p) {
          p.shuffle = m.shuffle === "on";
          this.pushState();
        }
        break;
      case "player_queue_changed":
        this.emit("queue", { pid: Number(m.pid) });
        break;
      case "player_playback_error":
        this.emit("toast", { message: m.error || "Playback error" });
        break;
    }
  }

  private async fetchAll<T>(command: string, params: Record<string, string | number | undefined>, pageSize: number, max = 1000) {
    const items: T[] = [];
    let count = Infinity;
    while (items.length < Math.min(count, max)) {
      const r = await this.heos.send<T[]>(command, { ...params, range: `${items.length},${items.length + pageSize - 1}` }, 30000);
      const page = r.payload ?? [];
      items.push(...page);
      count = Number(r.message.count);
      if (!Number.isFinite(count)) count = items.length;
      if (page.length < pageSize) break;
    }
    return { items, count };
  }

  async browse(sid?: string, cid?: string): Promise<{ items: BrowseItem[]; count: number }> {
    if (!sid) {
      const r = await this.heos.send<BrowseItem[]>("browse/get_music_sources");
      const items = (r.payload ?? []).filter((s) => s.available !== "false");
      return { items, count: items.length };
    }
    return this.fetchAll<BrowseItem>("browse/browse", { sid, cid }, 50);
  }

  queue(pid: string) {
    return this.fetchAll<QueueItem>("player/get_queue", { pid }, 100, 500);
  }

  async control(a: ControlAction) {
    const send = this.heos.send.bind(this.heos);
    switch (a.action) {
      case "play":
      case "pause":
      case "stop":
        return send("player/set_play_state", { pid: a.pid, state: a.action });
      case "next":
        return send("player/play_next", { pid: a.pid });
      case "previous":
        return send("player/play_previous", { pid: a.pid });
      case "volume": {
        const level = Math.max(0, Math.min(100, Math.round(a.level)));
        if (a.gid !== undefined) return send("group/set_volume", { gid: a.gid, level });
        return send("player/set_volume", { pid: a.pid, level });
      }
      case "mute": {
        const state = a.on ? "on" : "off";
        if (a.gid !== undefined) return send("group/set_mute", { gid: a.gid, state });
        return send("player/set_mute", { pid: a.pid, state });
      }
      case "playMode": {
        const p = this.state.players[a.pid];
        const repeat = a.repeat ?? p?.repeat ?? "off";
        const shuffle = (a.shuffle ?? p?.shuffle) ? "on" : "off";
        return send("player/set_play_mode", { pid: a.pid, repeat, shuffle });
      }
      case "group": {
        const pids = a.pids.filter((pid) => this.state.players[pid]);
        if (!pids.length) throw new Error("No speakers selected");
        return send("group/set_group", { pid: pids.join(",") }, 20000);
      }
      case "playQueue":
        return send("player/play_queue", { pid: a.pid, qid: a.qid });
      case "removeFromQueue":
        return send("player/remove_from_queue", { pid: a.pid, qid: a.qid });
      case "clearQueue":
        return send("player/clear_queue", { pid: a.pid });
      case "playItem":
        return this.playItem(a);
      default:
        throw new Error("Unknown action");
    }
  }

  private playItem(a: Extract<ControlAction, { action: "playItem" }>) {
    const { pid, sid, cid, item, index, mode = "now" } = a;
    const send = this.heos.send.bind(this.heos);
    if (sid === 1028 && index !== undefined) return send("browse/play_preset", { pid, preset: index + 1 });
    if (item.mid?.startsWith("inputs/")) return send("browse/play_input", { pid, spid: sid, input: item.mid });
    if (item.type === "station" && item.mid) {
      return send("browse/play_stream", { pid, sid, cid, mid: item.mid, name: item.name });
    }
    const aid = { now: 1, next: 2, end: 3, replace: 4 }[mode];
    if (item.container === "yes" && item.cid) {
      return send("browse/add_to_queue", { pid, sid, cid: item.cid, aid: mode === "now" ? 4 : aid });
    }
    if (item.mid) return send("browse/add_to_queue", { pid, sid, cid, mid: item.mid, aid });
    throw new Error("This item can’t be played");
  }
}

const hosts = (process.env.HEOS_HOSTS ?? process.env.HEOS_HOST ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const g = globalThis as unknown as { __heyoHub?: HeosHub };

/** Process-wide singleton (survives dev hot reloads). */
export function getHub(): HeosHub {
  return (g.__heyoHub ??= new HeosHub(hosts));
}
