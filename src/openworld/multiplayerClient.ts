// KaigoPass AI — Free-Plan Cloudflare WebSocket Multiplayer Client
// Idle-Zero Throttling (<=8Hz ONLY on motion/turn), Town 0 Offline, Graceful Offline Fallback.

export const MP_WS_BASE = 'wss://kaigopass-api.writermaya.workers.dev';
export const DEFAULT_ROOM_CODE = 'KYOTO-01';

export type MultiplayerStatus = 'offline' | 'connecting' | 'connected';

export interface MultiplayerSelfInfo {
  id: string;
  name: string;
  level: number;
  isPro: boolean;
  outfitId: string;
  x?: number;
  y?: number;
  z?: number;
  yaw?: number;
  town?: string;
}

export interface RemotePlayerState {
  id: string;
  name: string;
  level: number;
  isPro: boolean;
  outfitId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  spd: number;
  bike: boolean;
  town: string;
  lastSeenMs: number;
  activeEmoteId?: string | null;
  activeEmoteAt?: number;
}

export type DuelEvent =
  | {
      t: 'duel_invite';
      fromId: string;
      fromName: string;
      fromLevel: number;
      fromOutfitId: string;
      targetId: string;
      duelId: string;
      seed: number;
    }
  | {
      t: 'duel_accept';
      fromId: string;
      fromName: string;
      duelId: string;
    }
  | {
      t: 'duel_score';
      fromId: string;
      duelId: string;
      score: number;
      done: boolean;
    }
  | {
      t: 'trophy';
      fromId: string;
      winnerId: string;
    };

export interface ChatMessageEvent {
  id: string;
  name: string;
  text: string;
  ts: number;
  isSelf?: boolean;
}

export interface MultiplayerClientCallbacks {
  onStatusChange?: (status: MultiplayerStatus, roomCode: string, peerCount: number) => void;
  onPeersChange?: (peers: RemotePlayerState[]) => void;
  onRemoteEmote?: (playerId: string, emoteId: string) => void;
  onRemoteOutfit?: (playerId: string, outfitId: string) => void;
  onRemoteChat?: (msg: ChatMessageEvent) => void;
  onDuelEvent?: (evt: DuelEvent) => void;
}

export function normalizeRoomCode(raw?: string | null): string {
  const cleaned = String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 24);
  return cleaned.length >= 2 ? cleaned : DEFAULT_ROOM_CODE;
}

export function parseRoomCodeFromUrl(): string {
  if (typeof window === 'undefined') return DEFAULT_ROOM_CODE;
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('room');
    return raw ? normalizeRoomCode(raw) : DEFAULT_ROOM_CODE;
  } catch {
    return DEFAULT_ROOM_CODE;
  }
}

export function buildRoomShareUrl(roomCode: string): string {
  const code = normalizeRoomCode(roomCode);
  if (typeof window === 'undefined') return `https://kaigopassai.com/?room=${encodeURIComponent(code)}`;
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('room', code);
    return url.toString();
  } catch {
    return `https://kaigopassai.com/?room=${encodeURIComponent(code)}`;
  }
}

function normalizeYaw(raw: number, fallback = 0): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.atan2(Math.sin(n), Math.cos(n));
}

function shortestAngleDiff(a: number, b: number): number {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function sanitizeChatText(raw: string): string {
  return String(raw || '')
    .replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{FE0F}]/gu, '')
    .replace(/[\r\n\t]+/g, ' ')
    .normalize('NFC')
    .trim()
    .slice(0, 120);
}

const MOVE_MIN_INTERVAL_MS = 125; // max 8 Hz
const MOVE_DIST_THRESHOLD = 0.08; // meters
const MOVE_YAW_THRESHOLD = 0.12; // radians
const HEARTBEAT_INTERVAL_MS = 25000; // keeps mobile 4G/WiFi NAT & Cloudflare DO sockets alive!
const MAX_RECONNECT_DELAY_MS = 12000;

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private status: MultiplayerStatus = 'offline';
  private roomCode: string = DEFAULT_ROOM_CODE;
  private selfInfo: MultiplayerSelfInfo | null = null;
  private peers = new Map<string, RemotePlayerState>();
  private callbacks: MultiplayerClientCallbacks;
  private intentionalDisconnect = true;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private lifecycleAttached = false;

  // Idle-zero move tracking
  private lastMoveSentMs = 0;
  private lastSentX = Number.NaN;
  private lastSentY = Number.NaN;
  private lastSentZ = Number.NaN;
  private lastSentYaw = Number.NaN;
  private lastSentSpd = 0;
  private lastSentBike = false;
  private lastSentTown = '';

  constructor(callbacks: MultiplayerClientCallbacks = {}) {
    this.callbacks = callbacks;
  }

  setCallbacks(callbacks: MultiplayerClientCallbacks): void {
    this.callbacks = callbacks;
  }

  getStatus(): MultiplayerStatus {
    return this.status;
  }

  getRoomCode(): string {
    return this.roomCode;
  }

  isConnected(): boolean {
    return this.status === 'connected' && this.ws?.readyState === WebSocket.OPEN;
  }

  getPeers(): RemotePlayerState[] {
    return Array.from(this.peers.values());
  }

  connect(roomId: string, selfInfo: MultiplayerSelfInfo): void {
    const normalized = normalizeRoomCode(roomId);
    const sameRoomAndActive =
      !this.intentionalDisconnect &&
      this.roomCode === normalized &&
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING);

    this.selfInfo = {
      ...selfInfo,
      yaw: selfInfo.yaw !== undefined ? normalizeYaw(selfInfo.yaw) : undefined,
    };
    if (sameRoomAndActive) {
      this.sendOutfit(selfInfo.outfitId);
      return;
    }

    this.closeSocketInternal(true);
    this.roomCode = normalized;
    this.intentionalDisconnect = false;
    this.reconnectAttempts = 0;
    this.attachLifecycleListeners();
    this.openSocket();
  }

  forceReconnect(): void {
    if (this.intentionalDisconnect || !this.selfInfo) return;
    this.clearReconnectTimer();
    this.reconnectAttempts = 0;
    this.closeSocketInternal(false);
    this.openSocket();
  }

  disconnect(): void {
    this.intentionalDisconnect = true;
    this.detachLifecycleListeners();
    this.clearReconnectTimer();
    this.clearHeartbeat();
    this.closeSocketInternal(true);
    this.setStatus('offline');
  }

  updateSelfInfo(partial: Partial<MultiplayerSelfInfo>): void {
    if (!this.selfInfo) return;
    const prev = this.selfInfo;
    const next: MultiplayerSelfInfo = {
      ...prev,
      ...partial,
      yaw: partial.yaw !== undefined ? normalizeYaw(partial.yaw) : prev.yaw,
    };
    this.selfInfo = next;

    const identityChanged =
      (partial.id !== undefined && partial.id !== prev.id) ||
      (partial.name !== undefined && partial.name !== prev.name) ||
      (partial.level !== undefined && partial.level !== prev.level) ||
      (partial.isPro !== undefined && partial.isPro !== prev.isPro);

    if (identityChanged && this.isConnected()) {
      this.sendHello();
    } else if (partial.outfitId && partial.outfitId !== prev.outfitId) {
      this.sendOutfit(partial.outfitId);
    }
  }

  sendMove(
    x: number,
    y: number,
    z: number,
    yaw: number,
    spd: number,
    bike: boolean,
    town: string,
  ): void {
    const normYaw = normalizeYaw(yaw);
    if (this.selfInfo) {
      this.selfInfo.x = x;
      this.selfInfo.y = y;
      this.selfInfo.z = z;
      this.selfInfo.yaw = normYaw;
      this.selfInfo.town = town;
    }
    if (!this.isConnected()) return;

    const now = Date.now();
    if (now - this.lastMoveSentMs < MOVE_MIN_INTERVAL_MS) return;

    const firstSend = Number.isNaN(this.lastSentX);
    const dist = firstSend
      ? Infinity
      : Math.hypot(x - this.lastSentX, y - this.lastSentY, z - this.lastSentZ);
    const yawDelta = firstSend ? Infinity : shortestAngleDiff(normYaw, this.lastSentYaw);
    const stateChanged = bike !== this.lastSentBike || town !== this.lastSentTown;
    const justStopped = this.lastSentSpd > 0.05 && spd <= 0.05;

    if (
      !firstSend &&
      dist <= MOVE_DIST_THRESHOLD &&
      yawDelta <= MOVE_YAW_THRESHOLD &&
      !stateChanged &&
      !justStopped
    ) {
      return;
    }

    this.lastMoveSentMs = now;
    this.lastSentX = x;
    this.lastSentY = y;
    this.lastSentZ = z;
    this.lastSentYaw = normYaw;
    this.lastSentSpd = spd;
    this.lastSentBike = bike;
    this.lastSentTown = town;

    this.sendJson({
      t: 'move',
      x: round2(x),
      y: round2(y),
      z: round2(z),
      yaw: round2(normYaw),
      spd: round2(spd),
      bike: Boolean(bike),
      town,
    });
  }

  sendChat(text: string): void {
    const clean = sanitizeChatText(text);
    if (!clean) return;
    this.sendJson({ t: 'chat', text: clean });
  }

  sendEmote(emoteId: string): void {
    if (!emoteId) return;
    this.sendJson({ t: 'emote', emoteId });
  }

  sendOutfit(outfitId: string): void {
    if (!outfitId) return;
    if (this.selfInfo) this.selfInfo.outfitId = outfitId;
    this.sendJson({ t: 'outfit', outfitId });
  }

  sendDuelInvite(targetId: string, duelId: string, seed: number): void {
    this.sendJson({ t: 'duel_invite', targetId, duelId, seed });
  }

  sendDuelAccept(duelId: string): void {
    this.sendJson({ t: 'duel_accept', duelId });
  }

  sendDuelScore(duelId: string, score: number, done: boolean): void {
    this.sendJson({ t: 'duel_score', duelId, score: Math.round(score), done: Boolean(done) });
  }

  sendTrophy(winnerId: string): void {
    this.sendJson({ t: 'trophy', winnerId });
  }

  // ============================================================================
  // Internal WebSocket Lifecycle (Graceful Offline Fallback — Zero Throws)
  // ============================================================================
  private openSocket(): void {
    if (this.intentionalDisconnect || !this.selfInfo) return;
    if (typeof WebSocket === 'undefined') {
      this.setStatus('offline');
      return;
    }

    this.setStatus('connecting');
    const url = `${MP_WS_BASE}/ws/room/${encodeURIComponent(this.roomCode)}`;

    let ws: WebSocket;
    try {
      ws = new WebSocket(url);
    } catch {
      this.scheduleReconnect();
      return;
    }
    this.ws = ws;

    ws.onopen = () => {
      if (this.ws !== ws || this.intentionalDisconnect || !this.selfInfo) {
        try {
          ws.close();
        } catch {
          // ignore
        }
        return;
      }
      this.reconnectAttempts = 0;
      this.resetMoveCache();
      this.setStatus('connected');
      this.startHeartbeat();
      this.sendHello();
    };

    ws.onmessage = (ev) => {
      if (this.ws !== ws) return;
      this.handleMessage(ev.data);
    };

    ws.onerror = () => {
      // Quiet graceful fallback — onclose handles backoff
    };

    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      this.clearHeartbeat();
      if (this.peers.size > 0) {
        this.peers.clear();
        this.callbacks.onPeersChange?.([]);
      }
      if (this.intentionalDisconnect) {
        this.setStatus('offline');
      } else {
        this.scheduleReconnect();
      }
    };
  }

  private sendHello(): void {
    if (!this.selfInfo) return;
    this.sendJson({
      t: 'hello',
      id: this.selfInfo.id,
      name: this.selfInfo.name,
      level: this.selfInfo.level,
      isPro: this.selfInfo.isPro,
      outfitId: this.selfInfo.outfitId,
      x: round2(this.selfInfo.x ?? 0),
      y: round2(this.selfInfo.y ?? 0),
      z: round2(this.selfInfo.z ?? 24),
      yaw: round2(normalizeYaw(this.selfInfo.yaw ?? 0)),
      town: this.selfInfo.town ?? 'town1',
    });
  }

  private sendImmediatePosition(): void {
    if (!this.selfInfo || !this.isConnected()) return;
    this.sendJson({
      t: 'move',
      x: round2(this.selfInfo.x ?? 0),
      y: round2(this.selfInfo.y ?? 0),
      z: round2(this.selfInfo.z ?? 24),
      yaw: round2(normalizeYaw(this.selfInfo.yaw ?? 0)),
      spd: 0,
      bike: Boolean(this.lastSentBike),
      town: this.selfInfo.town ?? 'town1',
    });
  }

  private handleMessage(raw: unknown): void {
    if (typeof raw !== 'string') return;
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return;
    }

    const type = String(msg.t || '');
    const selfId = this.selfInfo?.id || '';
    const now = Date.now();

    if (type === 'welcome') {
      const list = Array.isArray(msg.peers) ? msg.peers : [];
      this.peers.clear();
      for (const p of list) {
        const parsed = this.parsePeer(p as Record<string, unknown>, now);
        if (parsed && parsed.id !== selfId) {
          this.peers.set(parsed.id, parsed);
        }
      }
      this.notifyPeersAndStatus();
      return;
    }

    if (type === 'join') {
      const parsed = this.parsePeer(msg.player as Record<string, unknown>, now);
      if (parsed && parsed.id !== selfId) {
        this.peers.set(parsed.id, parsed);
        this.notifyPeersAndStatus();
        // Immediately share our exact live coordinates with the newly arrived friend even if standing still!
        this.sendImmediatePosition();
      }
      return;
    }

    if (type === 'leave') {
      const id = String(msg.id || '');
      if (id && this.peers.delete(id)) {
        this.notifyPeersAndStatus();
      }
      return;
    }

    if (type === 'move') {
      const id = String(msg.id || '');
      if (!id || id === selfId) return;
      const existing = this.peers.get(id);
      if (existing) {
        existing.x = Number(msg.x ?? existing.x);
        existing.y = Number(msg.y ?? existing.y);
        existing.z = Number(msg.z ?? existing.z);
        existing.yaw = normalizeYaw(Number(msg.yaw ?? existing.yaw), existing.yaw);
        existing.spd = Number(msg.spd ?? 0);
        existing.bike = Boolean(msg.bike);
        existing.town = String(msg.town ?? existing.town);
        existing.lastSeenMs = now;
        this.callbacks.onPeersChange?.(this.getPeers());
      }
      return;
    }

    if (type === 'chat') {
      const id = String(msg.id || '');
      if (!id || id === selfId) return;
      const text = sanitizeChatText(String(msg.text || ''));
      if (!text) return;
      const existing = this.peers.get(id);
      const name = String(msg.name || existing?.name || 'Kyoto Trainee')
        .normalize('NFC')
        .slice(0, 32);
      const ts = Number.isFinite(Number(msg.ts)) && Number(msg.ts) > 0 ? Number(msg.ts) : now;
      if (existing) {
        existing.lastSeenMs = now;
      }
      this.callbacks.onRemoteChat?.({
        id,
        name,
        text,
        ts,
        isSelf: false,
      });
      return;
    }

    if (type === 'emote') {
      const id = String(msg.id || '');
      const emoteId = String(msg.emoteId || '');
      if (!id || id === selfId || !emoteId) return;
      const existing = this.peers.get(id);
      if (existing) {
        existing.activeEmoteId = emoteId;
        existing.activeEmoteAt = now;
        existing.lastSeenMs = now;
      }
      this.callbacks.onRemoteEmote?.(id, emoteId);
      return;
    }

    if (type === 'outfit') {
      const id = String(msg.id || '');
      const outfitId = String(msg.outfitId || '');
      if (!id || id === selfId || !outfitId) return;
      const existing = this.peers.get(id);
      if (existing) {
        existing.outfitId = outfitId;
        existing.lastSeenMs = now;
        this.callbacks.onPeersChange?.(this.getPeers());
      }
      this.callbacks.onRemoteOutfit?.(id, outfitId);
      return;
    }

    if (type === 'duel_invite') {
      const targetId = String(msg.targetId || '');
      if (targetId && targetId !== selfId) return;
      this.callbacks.onDuelEvent?.({
        t: 'duel_invite',
        fromId: String(msg.fromId || ''),
        fromName: String(msg.fromName || 'Trainee'),
        fromLevel: Number(msg.fromLevel || 1),
        fromOutfitId: String(msg.fromOutfitId || 'starter_trainee'),
        targetId,
        duelId: String(msg.duelId || ''),
        seed: Number(msg.seed || 1),
      });
      return;
    }

    if (type === 'duel_accept') {
      this.callbacks.onDuelEvent?.({
        t: 'duel_accept',
        fromId: String(msg.fromId || ''),
        fromName: String(msg.fromName || 'Trainee'),
        duelId: String(msg.duelId || ''),
      });
      return;
    }

    if (type === 'duel_score') {
      this.callbacks.onDuelEvent?.({
        t: 'duel_score',
        fromId: String(msg.fromId || ''),
        duelId: String(msg.duelId || ''),
        score: Number(msg.score || 0),
        done: Boolean(msg.done),
      });
      return;
    }

    if (type === 'trophy') {
      this.callbacks.onDuelEvent?.({
        t: 'trophy',
        fromId: String(msg.fromId || ''),
        winnerId: String(msg.winnerId || ''),
      });
    }
  }

  private parsePeer(raw: Record<string, unknown> | undefined, now: number): RemotePlayerState | null {
    if (!raw || typeof raw !== 'object') return null;
    const id = String(raw.id || '');
    if (!id) return null;
    return {
      id,
      name: String(raw.name || 'Kyoto Trainee').slice(0, 32),
      level: Math.max(1, Math.round(Number(raw.level || 1))),
      isPro: Boolean(raw.isPro),
      outfitId: String(raw.outfitId || 'starter_trainee'),
      x: Number(raw.x || 0),
      y: Number(raw.y || 0),
      z: Number(raw.z || 24),
      yaw: normalizeYaw(Number(raw.yaw ?? 0), 0),
      spd: Number(raw.spd || 0),
      bike: Boolean(raw.bike),
      town: String(raw.town || 'town1'),
      lastSeenMs: now,
    };
  }

  private sendJson(payload: Record<string, unknown>): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    try {
      this.ws.send(JSON.stringify(payload));
    } catch {
      // Quiet fallback
    }
  }

  private scheduleReconnect(): void {
    if (this.intentionalDisconnect) {
      this.setStatus('offline');
      return;
    }
    this.setStatus('offline');
    // Gentle capped backoff — never permanently gives up while in Online Towns 1-5!
    const delayMs = Math.min(MAX_RECONNECT_DELAY_MS, 1500 * Math.pow(1.65, Math.min(this.reconnectAttempts, 6)));
    this.reconnectAttempts += 1;
    this.clearReconnectTimer();
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.intentionalDisconnect && (typeof document === 'undefined' || !document.hidden)) {
        this.openSocket();
      }
    }, delayMs);
  }

  private startHeartbeat(): void {
    this.clearHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      if (this.isConnected()) {
        this.sendJson({ t: 'ping' });
      }
    }, HEARTBEAT_INTERVAL_MS);
  }

  private clearHeartbeat(): void {
    if (this.heartbeatTimer !== null) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private handleOnlineOrVisible = (): void => {
    if (this.intentionalDisconnect || !this.selfInfo) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    if (!this.ws || this.ws.readyState === WebSocket.CLOSED || this.ws.readyState === WebSocket.CLOSING) {
      this.reconnectAttempts = 0;
      this.clearReconnectTimer();
      this.openSocket();
    }
  };

  private attachLifecycleListeners(): void {
    if (this.lifecycleAttached || typeof window === 'undefined') return;
    this.lifecycleAttached = true;
    window.addEventListener('online', this.handleOnlineOrVisible);
    document.addEventListener('visibilitychange', this.handleOnlineOrVisible);
  }

  private detachLifecycleListeners(): void {
    if (!this.lifecycleAttached || typeof window === 'undefined') return;
    this.lifecycleAttached = false;
    window.removeEventListener('online', this.handleOnlineOrVisible);
    document.removeEventListener('visibilitychange', this.handleOnlineOrVisible);
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private resetMoveCache(): void {
    this.lastMoveSentMs = 0;
    this.lastSentX = Number.NaN;
    this.lastSentY = Number.NaN;
    this.lastSentZ = Number.NaN;
    this.lastSentYaw = Number.NaN;
    this.lastSentSpd = 0;
    this.lastSentBike = false;
    this.lastSentTown = '';
  }

  private closeSocketInternal(clearPeers: boolean): void {
    const old = this.ws;
    this.ws = null;
    if (old) {
      old.onopen = null;
      old.onmessage = null;
      old.onerror = null;
      old.onclose = null;
      try {
        old.close(1000, 'client_disconnect');
      } catch {
        // ignore
      }
    }
    if (clearPeers && this.peers.size > 0) {
      this.peers.clear();
      this.callbacks.onPeersChange?.([]);
    }
  }

  private setStatus(next: MultiplayerStatus): void {
    if (this.status === next) return;
    this.status = next;
    this.callbacks.onStatusChange?.(next, this.roomCode, this.peers.size);
  }

  private notifyPeersAndStatus(): void {
    this.callbacks.onPeersChange?.(this.getPeers());
    this.callbacks.onStatusChange?.(this.status, this.roomCode, this.peers.size);
  }
}
