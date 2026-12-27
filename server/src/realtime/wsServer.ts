import crypto from 'node:crypto';
import type http from 'node:http';
import type { Duplex } from 'node:stream';
import { resolveUserFromCookieHeader, type AuthUser } from '../middleware/auth.ts';

const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_FRAME_SIZE = 64 * 1024; // 64 KB

interface WsClient {
  id: string;
  socket: Duplex;
  user: AuthUser | null;
  channelSlug: string;
  buffer: Buffer;
  isAlive: boolean;
}

const clients = new Set<WsClient>();

function encodeTextFrame(payload: string): Buffer {
  const data = Buffer.from(payload, 'utf8');
  const len = data.length;
  let header: Buffer;

  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x81; // FIN + text opcode
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }

  return Buffer.concat([header, data]);
}

function encodeControlFrame(opcode: number): Buffer {
  return Buffer.from([0x80 | opcode, 0x00]);
}

function sendJson(client: WsClient, event: string, data: unknown): void {
  if (client.socket.destroyed || !client.socket.writable) return;
  try {
    client.socket.write(encodeTextFrame(JSON.stringify({ event, data })));
  } catch {
    cleanupClient(client);
  }
}

export function getOnlineUsers(): Array<{ id: number; fullName: string; role: 'STUDENT' | 'ADMIN' }> {
  const unique = new Map<number, { id: number; fullName: string; role: 'STUDENT' | 'ADMIN' }>();
  for (const c of clients) {
    if (c.user) {
      unique.set(c.user.id, {
        id: c.user.id,
        fullName: c.user.fullName,
        role: c.user.role,
      });
    }
  }
  return Array.from(unique.values());
}

export function broadcastPresence(): void {
  const onlineUsers = getOnlineUsers();
  const onlineIds = onlineUsers.map((u) => u.id);
  for (const client of clients) {
    sendJson(client, 'presence:update', { onlineIds, onlineUsers });
  }
}

export function broadcastToChannel(channelSlug: string, event: string, data: unknown): void {
  for (const client of clients) {
    if (client.channelSlug === channelSlug) {
      sendJson(client, event, data);
    }
  }
}

export function broadcastToAll(event: string, data: unknown): void {
  for (const client of clients) {
    sendJson(client, event, data);
  }
}

export function broadcastToUser(userId: number, event: string, data: unknown): void {
  for (const client of clients) {
    if (client.user?.id === userId) {
      sendJson(client, event, data);
    }
  }
}

function cleanupClient(client: WsClient): void {
  if (!clients.has(client)) return;
  clients.delete(client);
  if (!client.socket.destroyed) {
    try {
      client.socket.destroy();
    } catch {
      // ignore
    }
  }
  if (client.user) {
    broadcastPresence();
  }
}

function handleIncomingMessage(client: WsClient, rawText: string): void {
  let msg: { event?: string; data?: any };
  try {
    msg = JSON.parse(rawText);
  } catch {
    return;
  }

  if (msg.event === 'channel:subscribe' && typeof msg.data?.channelSlug === 'string') {
    const slug = msg.data.channelSlug.trim().slice(0, 64);
    if (slug) {
      client.channelSlug = slug;
    }
    return;
  }

  if (msg.event === 'typing:start' && client.user && client.channelSlug) {
    for (const peer of clients) {
      if (peer !== client && peer.channelSlug === client.channelSlug) {
        sendJson(peer, 'typing:update', {
          channelSlug: client.channelSlug,
          userId: client.user.id,
          fullName: client.user.fullName,
          isTyping: true,
        });
      }
    }
    return;
  }

  if (msg.event === 'typing:stop' && client.user && client.channelSlug) {
    for (const peer of clients) {
      if (peer !== client && peer.channelSlug === client.channelSlug) {
        sendJson(peer, 'typing:update', {
          channelSlug: client.channelSlug,
          userId: client.user.id,
          fullName: client.user.fullName,
          isTyping: false,
        });
      }
    }
  }
}

function processBuffer(client: WsClient): void {
  while (client.buffer.length >= 2) {
    const firstByte = client.buffer[0];
    const secondByte = client.buffer[1];
    const opcode = firstByte & 0x0f;
    const isMasked = (secondByte & 0x80) !== 0;
    let payloadLen = secondByte & 0x7f;
    let offset = 2;

    if (payloadLen === 126) {
      if (client.buffer.length < 4) return;
      payloadLen = client.buffer.readUInt16BE(2);
      offset = 4;
    } else if (payloadLen === 127) {
      if (client.buffer.length < 10) return;
      const bigLen = client.buffer.readBigUInt64BE(2);
      if (bigLen > BigInt(MAX_FRAME_SIZE)) {
        cleanupClient(client);
        return;
      }
      payloadLen = Number(bigLen);
      offset = 10;
    }

    if (payloadLen > MAX_FRAME_SIZE) {
      cleanupClient(client);
      return;
    }

    const maskLen = isMasked ? 4 : 0;
    const frameTotalLen = offset + maskLen + payloadLen;
    if (client.buffer.length < frameTotalLen) return;

    const mask = isMasked ? client.buffer.subarray(offset, offset + 4) : null;
    const payload = Buffer.from(client.buffer.subarray(offset + maskLen, frameTotalLen));
    client.buffer = client.buffer.subarray(frameTotalLen);

    if (mask) {
      for (let i = 0; i < payload.length; i++) {
        payload[i] ^= mask[i & 3];
      }
    }

    if (opcode === 0x8) {
      // Close frame
      cleanupClient(client);
      return;
    } else if (opcode === 0x9) {
      // Ping -> respond with Pong
      if (!client.socket.destroyed && client.socket.writable) {
        client.socket.write(encodeControlFrame(0xa));
      }
    } else if (opcode === 0xa) {
      // Pong
      client.isAlive = true;
    } else if (opcode === 0x1) {
      // Text frame
      client.isAlive = true;
      handleIncomingMessage(client, payload.toString('utf8'));
    }
  }
}

export function initWebSocketServer(server: http.Server): void {
  server.on('upgrade', (req, socket, _head) => {
    const urlPath = (req.url || '').split('?')[0];
    if (urlPath !== '/ws') {
      return;
    }

    const key = req.headers['sec-websocket-key'];
    if (typeof key !== 'string' || !key) {
      socket.destroy();
      return;
    }

    const accept = crypto.createHash('sha1').update(key + WS_GUID).digest('base64');
    const headers = [
      'HTTP/1.1 101 Switching Protocols',
      'Upgrade: websocket',
      'Connection: Upgrade',
      `Sec-WebSocket-Accept: ${accept}`,
      '\r\n',
    ];
    socket.write(headers.join('\r\n'));

    const user = resolveUserFromCookieHeader(req.headers.cookie) || null;
    const client: WsClient = {
      id: crypto.randomUUID(),
      socket,
      user,
      channelSlug: 'general',
      buffer: Buffer.alloc(0),
      isAlive: true,
    };

    clients.add(client);

    const onlineUsers = getOnlineUsers();
    sendJson(client, 'connected', {
      authenticated: Boolean(user),
      userId: user?.id || null,
      onlineIds: onlineUsers.map((u) => u.id),
      onlineUsers,
    });
    if (user) {
      broadcastPresence();
    }

    socket.on('data', (chunk: Buffer) => {
      client.buffer = Buffer.concat([client.buffer, chunk]);
      processBuffer(client);
    });

    socket.on('error', () => cleanupClient(client));
    socket.on('close', () => cleanupClient(client));
    socket.on('end', () => cleanupClient(client));
  });

  // Periodic ping to prune stale connections
  const interval = setInterval(() => {
    for (const client of clients) {
      if (!client.isAlive) {
        cleanupClient(client);
        continue;
      }
      client.isAlive = false;
      if (!client.socket.destroyed && client.socket.writable) {
        try {
          client.socket.write(encodeControlFrame(0x9));
        } catch {
          cleanupClient(client);
        }
      }
    }
  }, 30_000);
  interval.unref();
}
