import "server-only";
import net from "node:net";
import dgram from "node:dgram";
import { EventEmitter } from "node:events";

// HEOS CLI protocol: line-based JSON over TCP 1255.
// https://rn.dmglobal.com/usmodel/HEOS_CLI_ProtocolSpecification-Version-1.17.pdf

type Params = Record<string, string | number | undefined | null>;
export type Message = Record<string, string>;
export interface HeosResponse<P = unknown> {
  message: Message;
  payload?: P;
  options?: unknown;
}

interface Pending {
  command: string;
  params: Record<string, string | number>;
  resolve: (r: HeosResponse<never>) => void;
  reject: (e: Error) => void;
  timer: NodeJS.Timeout;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const log = (...a: unknown[]) => console.log("[heos]", ...a);

// HEOS wants &, = and % inside values escaped.
const encodeValue = (v: string | number) =>
  String(v).replace(/%/g, "%25").replace(/&/g, "%26").replace(/=/g, "%3D");

function parseMessage(msg: string | undefined): Message {
  const out: Message = {};
  for (const part of String(msg ?? "").split("&")) {
    if (!part) continue;
    const i = part.indexOf("=");
    const key = i < 0 ? part : part.slice(0, i);
    const raw = i < 0 ? "" : part.slice(i + 1);
    try {
      out[key] = decodeURIComponent(raw);
    } catch {
      out[key] = raw;
    }
  }
  return out;
}

/** SSDP search; only works where the process can see LAN multicast (e.g. hostNetwork). */
export function discover(timeout = 3000): Promise<string[]> {
  return new Promise((resolve) => {
    const found = new Set<string>();
    const sock = dgram.createSocket({ type: "udp4", reuseAddr: true });
    const msg = Buffer.from(
      "M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\n" +
        'ST: urn:schemas-denon-com:device:ACT-Denon:1\r\nMAN: "ssdp:discover"\r\nMX: 2\r\n\r\n',
    );
    const send = () => sock.send(msg, 1900, "239.255.255.250", () => {});
    sock.on("message", (m, rinfo) => {
      if (/ACT-Denon/i.test(m.toString())) found.add(rinfo.address);
    });
    sock.on("error", () => {});
    sock.bind(() => {
      send();
      setTimeout(send, 800);
    });
    setTimeout(() => {
      try {
        sock.close();
      } catch {}
      resolve([...found]);
    }, timeout);
  });
}

export class HeosClient extends EventEmitter {
  hosts: string[];
  host: string | null = null;
  connected = false;
  private sock: net.Socket | null = null;
  private pending: Pending[] = [];

  constructor(hosts: string[]) {
    super();
    this.hosts = [...new Set(hosts)];
  }

  addHosts(list: string[]) {
    for (const h of list) if (h && !this.hosts.includes(h)) this.hosts.push(h);
  }

  /** Connect forever: reconnects with backoff, falls back to other speakers. */
  async run() {
    let delay = 1000;
    for (;;) {
      if (!this.hosts.length) {
        log("No HEOS_HOSTS configured, trying SSDP discovery");
        this.addHosts(await discover());
      }
      const order = this.host ? [this.host, ...this.hosts.filter((h) => h !== this.host)] : [...this.hosts];
      for (const host of order) {
        try {
          const closed = await this.connect(host);
          delay = 1000;
          await closed;
          break;
        } catch (e) {
          log(`${host}: ${(e as Error).message}`);
        }
      }
      if (!this.connected) {
        await sleep(delay);
        delay = Math.min(delay * 2, 30000);
        if (delay >= 8000) this.addHosts(await discover(2000));
      }
    }
  }

  private connect(host: string): Promise<Promise<void>> {
    return new Promise((resolve, reject) => {
      const sock = net.connect({ host, port: 1255 });
      sock.setEncoding("utf8");
      sock.setKeepAlive(true, 10000);
      sock.setTimeout(5000);
      let buf = "";
      let opened = false;
      let heartbeat: NodeJS.Timeout | undefined;

      sock.once("connect", async () => {
        opened = true;
        sock.setTimeout(0);
        this.sock = sock;
        this.host = host;
        this.connected = true;
        log(`connected to ${host}`);
        resolve(new Promise<void>((res) => sock.once("close", () => res())));
        heartbeat = setInterval(() => {
          this.send("system/heart_beat", {}, 10000).catch(() => sock.destroy());
        }, 25000);
        try {
          await this.send("system/register_for_change_events", { enable: "on" });
          this.emit("connected", host);
        } catch (e) {
          log("could not register for events:", (e as Error).message);
          sock.destroy();
        }
      });

      sock.on("timeout", () => sock.destroy(new Error("connect timeout")));
      sock.on("error", (e) => {
        if (!opened) reject(e);
      });
      sock.on("data", (chunk: string) => {
        buf += chunk;
        let i;
        while ((i = buf.indexOf("\r\n")) >= 0) {
          const line = buf.slice(0, i);
          buf = buf.slice(i + 2);
          if (line.trim()) this.onLine(line);
        }
      });
      sock.on("close", () => {
        clearInterval(heartbeat);
        if (this.sock !== sock) return;
        this.sock = null;
        this.connected = false;
        for (const p of this.pending.splice(0)) {
          clearTimeout(p.timer);
          p.reject(new Error("HEOS connection closed"));
        }
        log(`disconnected from ${host}`);
        this.emit("disconnected");
      });
    });
  }

  private onLine(line: string) {
    let msg: { heos?: { command?: string; result?: string; message?: string }; payload?: unknown; options?: unknown };
    try {
      msg = JSON.parse(line);
    } catch {
      return;
    }
    const command = msg.heos?.command;
    if (!command) return;
    const m = parseMessage(msg.heos?.message);
    if (command.startsWith("event/")) {
      this.emit("event", command.slice(6), m);
      return;
    }
    // Slow commands answer "command under process" first and the real result later.
    if ("command under process" in m) return;
    const idx = this.pending.findIndex(
      (p) =>
        p.command === command &&
        (["pid", "gid", "sid", "cid"] as const).every(
          (k) => p.params[k] === undefined || m[k] === undefined || String(p.params[k]) === m[k],
        ),
    );
    if (idx < 0) return;
    const [p] = this.pending.splice(idx, 1);
    clearTimeout(p.timer);
    if (msg.heos?.result === "success") p.resolve({ message: m, payload: msg.payload as never, options: msg.options });
    else p.reject(new Error(m.text || `HEOS error on ${command}`));
  }

  send<P = unknown>(command: string, params: Params = {}, timeout = 15000): Promise<HeosResponse<P>> {
    const sock = this.sock;
    if (!this.connected || !sock) return Promise.reject(new Error("Not connected to HEOS"));
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ""),
    ) as Record<string, string | number>;
    const qs = Object.entries(clean)
      .map(([k, v]) => `${k}=${encodeValue(v)}`)
      .join("&");
    return new Promise((resolve, reject) => {
      const p: Pending = {
        command,
        params: clean,
        resolve: resolve as Pending["resolve"],
        reject,
        timer: setTimeout(() => {
          const i = this.pending.indexOf(p);
          if (i >= 0) this.pending.splice(i, 1);
          reject(new Error(`HEOS timed out on ${command}`));
        }, timeout),
      };
      this.pending.push(p);
      sock.write(`heos://${command}${qs ? "?" + qs : ""}\r\n`);
    });
  }
}
