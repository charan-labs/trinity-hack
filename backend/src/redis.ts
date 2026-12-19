import net from 'node:net';
import tls from 'node:tls';

interface PendingCommand {
  resolve: (val: unknown) => void;
  reject: (err: Error) => void;
}

/**
 * Lightweight, zero-dependency RESP2 Redis client for distributed caching
 * and distributed rate limiting. Activates automatically when REDIS_URL is set,
 * and degrades gracefully to local memory if Redis is absent or unreachable.
 */
class LightweightRedisClient {
  private readonly urlStr: string;
  private socket: net.Socket | tls.TLSSocket | null = null;
  private connected = false;
  private connecting = false;
  private buffer = Buffer.alloc(0);
  private queue: PendingCommand[] = [];
  private reconnectDelayMs = 1000;
  private errorCount = 0;

  constructor(urlStr: string) {
    this.urlStr = urlStr.trim();
    if (this.urlStr) {
      this.connect();
    }
  }

  isEnabled(): boolean {
    return Boolean(this.urlStr);
  }

  isConnected(): boolean {
    return this.connected;
  }

  getErrors(): number {
    return this.errorCount;
  }

  private connect(): void {
    if (!this.urlStr || this.connecting || this.connected) return;
    this.connecting = true;

    try {
      const parsed = new URL(this.urlStr);
      const isTls = parsed.protocol === 'rediss:';
      const host = parsed.hostname;
      const port = Number(parsed.port || (isTls ? 6380 : 6379));
      const password = decodeURIComponent(parsed.password || '');
      const username = decodeURIComponent(parsed.username || '');

      const onConnect = () => {
        this.connecting = false;
        this.connected = true;
        this.reconnectDelayMs = 1000;
        if (password) {
          const authArgs = username ? ['AUTH', username, password] : ['AUTH', password];
          void this.sendCommand(authArgs).catch(() => {});
        }
      };

      const sock = isTls
        ? tls.connect({ host, port, servername: host }, onConnect)
        : net.createConnection({ host, port }, onConnect);

      sock.setKeepAlive(true, 15000);
      sock.setNoDelay(true);
      this.socket = sock;

      sock.on('data', (chunk: Buffer) => {
        this.buffer = Buffer.concat([this.buffer, chunk]);
        this.drainResponses();
      });

      sock.on('error', () => {
        this.errorCount += 1;
        this.handleDisconnect();
      });

      sock.on('close', () => {
        this.handleDisconnect();
      });
    } catch {
      this.connecting = false;
      this.errorCount += 1;
      this.scheduleReconnect();
    }
  }

  private handleDisconnect(): void {
    this.connected = false;
    this.connecting = false;
    if (this.socket) {
      this.socket.destroy();
      this.socket = null;
    }
    this.buffer = Buffer.alloc(0);
    while (this.queue.length > 0) {
      const pending = this.queue.shift();
      pending?.reject(new Error('Redis connection closed'));
    }
    this.scheduleReconnect();
  }

  private scheduleReconnect(): void {
    if (!this.urlStr) return;
    const delay = this.reconnectDelayMs;
    this.reconnectDelayMs = Math.min(30000, this.reconnectDelayMs * 2);
    setTimeout(() => this.connect(), delay).unref();
  }

  private encodeCommand(args: string[]): Buffer {
    const parts: string[] = [`*${args.length}\r\n`];
    for (const arg of args) {
      const byteLen = Buffer.byteLength(arg, 'utf8');
      parts.push(`$${byteLen}\r\n${arg}\r\n`);
    }
    return Buffer.from(parts.join(''), 'utf8');
  }

  private parseNextResp(): { ok: boolean; value?: unknown; error?: string; bytes: number } {
    const crlf = this.buffer.indexOf('\r\n');
    if (crlf === -1) return { ok: false, bytes: 0 };

    const prefix = String.fromCharCode(this.buffer[0]);
    const header = this.buffer.slice(1, crlf).toString('utf8');

    if (prefix === '+' || prefix === '-' || prefix === ':') {
      const bytes = crlf + 2;
      if (prefix === '-') return { ok: true, error: header, bytes };
      if (prefix === ':') return { ok: true, value: Number(header), bytes };
      return { ok: true, value: header, bytes };
    }

    if (prefix === '$') {
      const len = Number.parseInt(header, 10);
      if (len === -1) return { ok: true, value: null, bytes: crlf + 2 };
      const totalBytes = crlf + 2 + len + 2;
      if (this.buffer.length < totalBytes) return { ok: false, bytes: 0 };
      const str = this.buffer.slice(crlf + 2, crlf + 2 + len).toString('utf8');
      return { ok: true, value: str, bytes: totalBytes };
    }

    return { ok: true, value: null, bytes: crlf + 2 };
  }

  private drainResponses(): void {
    while (this.queue.length > 0 && this.buffer.length > 0) {
      const parsed = this.parseNextResp();
      if (!parsed.ok) break;
      this.buffer = this.buffer.slice(parsed.bytes);
      const pending = this.queue.shift();
      if (!pending) continue;
      if (parsed.error) pending.reject(new Error(parsed.error));
      else pending.resolve(parsed.value);
    }
  }

  async sendCommand(args: string[], timeoutMs = 1500): Promise<unknown> {
    if (!this.connected || !this.socket) {
      throw new Error('Redis not connected');
    }
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const idx = this.queue.findIndex((q) => q.resolve === wrappedResolve);
        if (idx !== -1) this.queue.splice(idx, 1);
        reject(new Error('Redis command timeout'));
      }, timeoutMs);
      timer.unref();

      const wrappedResolve = (val: unknown) => {
        clearTimeout(timer);
        resolve(val);
      };
      const wrappedReject = (err: Error) => {
        clearTimeout(timer);
        reject(err);
      };

      this.queue.push({ resolve: wrappedResolve, reject: wrappedReject });
      this.socket!.write(this.encodeCommand(args));
    });
  }
}

const redisClient = new LightweightRedisClient(process.env.REDIS_URL || '');

export function getRedisStatus(): { enabled: boolean; connected: boolean; errors: number } {
  return {
    enabled: redisClient.isEnabled(),
    connected: redisClient.isConnected(),
    errors: redisClient.getErrors(),
  };
}

export async function redisGet(key: string): Promise<string | null> {
  if (!redisClient.isConnected()) return null;
  try {
    const val = await redisClient.sendCommand(['GET', key]);
    return typeof val === 'string' ? val : null;
  } catch {
    return null;
  }
}

export async function redisSetEx(key: string, ttlSeconds: number, value: string): Promise<void> {
  if (!redisClient.isConnected()) return;
  try {
    await redisClient.sendCommand(['SETEX', key, String(Math.max(1, Math.ceil(ttlSeconds))), value]);
  } catch {
    // Graceful fallback to local cache
  }
}

export async function redisDel(...keys: string[]): Promise<void> {
  if (!redisClient.isConnected() || keys.length === 0) return;
  try {
    await redisClient.sendCommand(['DEL', ...keys]);
  } catch {
    // Ignore transient Redis errors
  }
}

export async function redisIncrWithExpire(key: string, ttlSeconds: number): Promise<number | null> {
  if (!redisClient.isConnected()) return null;
  try {
    const count = await redisClient.sendCommand(['INCR', key]);
    if (count === 1) {
      await redisClient.sendCommand(['EXPIRE', key, String(Math.max(1, Math.ceil(ttlSeconds)))]);
    }
    return typeof count === 'number' ? count : null;
  } catch {
    return null;
  }
}
