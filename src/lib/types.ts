export type PlayState = "play" | "pause" | "stop";
export type RepeatMode = "off" | "on_all" | "on_one";

export interface Media {
  type?: string;
  song?: string;
  station?: string;
  album?: string;
  artist?: string;
  image_url?: string;
  mid?: string;
  qid?: number;
  sid?: number;
}

export interface Progress {
  cur: number;
  duration: number;
  at: number;
}

export interface Player {
  pid: number;
  name: string;
  model: string;
  ip: string;
  network: string;
  gid: number | null;
  state: PlayState;
  volume: number;
  mute: boolean;
  repeat: RepeatMode;
  shuffle: boolean;
  media: Media | null;
  progress: Progress;
}

export interface HeosGroup {
  gid: number;
  name: string;
  leader: number;
  members: number[];
  volume: number;
  mute: boolean;
}

export interface SystemState {
  connected: boolean;
  host: string | null;
  players: Record<string, Player>;
  groups: Record<string, HeosGroup>;
}

export interface BrowseItem {
  name: string;
  image_url?: string;
  type?: string;
  sid?: number;
  cid?: string;
  mid?: string;
  container?: "yes" | "no";
  playable?: "yes" | "no";
  artist?: string;
  album?: string;
  available?: string;
}

export interface QueueItem {
  song: string;
  album: string;
  artist: string;
  image_url: string;
  qid: number;
  mid: string;
}

export type QueueMode = "now" | "next" | "end" | "replace";

export type ControlAction =
  | { action: "play" | "pause" | "stop" | "next" | "previous" | "clearQueue"; pid: number }
  | { action: "volume"; pid?: number; gid?: number; level: number }
  | { action: "mute"; pid?: number; gid?: number; on: boolean }
  | { action: "playMode"; pid: number; repeat?: RepeatMode; shuffle?: boolean }
  | { action: "group"; pids: number[] }
  | { action: "playQueue" | "removeFromQueue"; pid: number; qid: number }
  | { action: "playItem"; pid: number; sid: number; cid?: string; item: BrowseItem; index?: number; mode?: QueueMode };
