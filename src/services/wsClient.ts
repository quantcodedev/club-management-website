type WsEventHandler = (payload: any) => void;

class RealtimeClient {
  private ws: WebSocket | null = null;
  private listeners = new Map<string, Set<WsEventHandler>>();
  private activeChannel: string | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectAttempts = 0;
  private shouldConnect = false;
  private isConnected = false;

  connect() {
    this.shouldConnect = true;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws`;

    try {
      const socket = new WebSocket(url);
      this.ws = socket;

      socket.onopen = () => {
        this.isConnected = true;
        this.reconnectAttempts = 0;
        if (this.activeChannel) {
          this.sendRaw({ event: 'channel:subscribe', data: { channelSlug: this.activeChannel } });
        }
        this.emit('ws:connected', { connected: true });
      };

      socket.onmessage = (event) => {
        try {
          const parsed = JSON.parse(String(event.data));
          if (parsed && typeof parsed.event === 'string') {
            this.emit(parsed.event, parsed.data);
          }
        } catch {
          // ignore malformed frame
        }
      };

      socket.onclose = () => {
        const wasConnected = this.isConnected;
        this.isConnected = false;
        this.ws = null;
        if (wasConnected) {
          this.emit('ws:disconnected', { connected: false });
        }
        if (this.shouldConnect) {
          this.scheduleReconnect();
        }
      };

      socket.onerror = () => {
        socket.close();
      };
    } catch {
      if (this.shouldConnect) {
        this.scheduleReconnect();
      }
    }
  }

  disconnect() {
    this.shouldConnect = false;
    this.isConnected = false;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  reconnectWithSession() {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.connect();
  }

  subscribeChannel(slug: string | null) {
    this.activeChannel = slug;
    if (slug && this.ws?.readyState === WebSocket.OPEN) {
      this.sendRaw({ event: 'channel:subscribe', data: { channelSlug: slug } });
    }
  }

  sendTyping(isTyping: boolean) {
    if (this.activeChannel && this.ws?.readyState === WebSocket.OPEN) {
      this.sendRaw({
        event: isTyping ? 'typing:start' : 'typing:stop',
        data: { channelSlug: this.activeChannel },
      });
    }
  }

  on(event: string, handler: WsEventHandler) {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(handler);
    return () => {
      set?.delete(handler);
    };
  }

  getConnected() {
    return this.isConnected;
  }

  private emit(event: string, payload: any) {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of set) {
      try {
        fn(payload);
      } catch {
        // isolate listener errors
      }
    }
  }

  private sendRaw(data: Record<string, unknown>) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data));
    }
  }

  private scheduleReconnect() {
    if (this.reconnectTimer) return;
    const delay = Math.min(10000, 800 * Math.pow(1.6, this.reconnectAttempts));
    this.reconnectAttempts += 1;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (this.shouldConnect) this.connect();
    }, delay);
  }
}

export const wsClient = new RealtimeClient();
