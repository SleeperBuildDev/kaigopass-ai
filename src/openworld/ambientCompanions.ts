// KaigoPass AI — Live Free-Plan Multiplayer Peers + Auto-Scaled Living Ambient Companions
// - Town 0 = 100% OFFLINE (WebSocket disconnected, 0 server requests, all social avatars hidden!)
// - Towns 1-5 = LIVE ONLINE (Cloudflare DO WebSocket + auto-scaled companions = max(0, 8 - realPeers))
// - Smooth interpolation, crisp CanvasTexture nameplates, Legendary outfits/emotes, Joinable Boombox Dance,
//   and raycastable tap targets for 1v1 SSW Quiz Battles!
// Strictly ZERO Unicode emojis, 100% NFC Burmese Unicode.

import * as THREE from 'three';
import {
  VoxelBuilder,
  createStudentAvatar,
  type StudentAvatar,
  type ToonKit,
} from '../components/kaigoVoxel';
import {
  createAvatarCosmeticController,
  type AvatarCosmeticController,
} from './avatarEffects';
import {
  DEFAULT_ROOM_CODE,
  MultiplayerClient,
  normalizeRoomCode,
  type DuelEvent,
  type MultiplayerSelfInfo,
  type MultiplayerStatus,
  type RemotePlayerState,
} from './multiplayerClient';
import type { TownId } from './worldTypes';

export interface SocialPlayerIdentity {
  id: string;
  name: string;
  level: number;
  isPro: boolean;
}

export interface OnlineMultiplayerState {
  status: MultiplayerStatus;
  roomCode: string;
  realPeerCount: number;
  ambientCount: number;
  totalVisibleCount: number;
  inOnlineWorld: boolean;
}

export interface SocialPlayerTarget {
  id: string;
  name: string;
  level: number;
  isPro: boolean;
  outfitId: string;
  isCompanion: boolean;
  isDancing?: boolean;
  activeEmoteId?: string | null;
}

export interface JoinableDancePrompt {
  hostId: string;
  hostName: string;
  emoteId: string;
  distanceMeters: number;
}

export interface SocialWorldCallbacks {
  onOnlineStateChange?: (state: OnlineMultiplayerState) => void;
  onJoinableDanceChange?: (dance: JoinableDancePrompt | null) => void;
  onDuelEvent?: (evt: DuelEvent) => void;
}

interface CompanionBlueprint {
  id: string;
  name: string;
  level: number;
  isPro: boolean;
  outfitId: string;
  hasBike: boolean;
  speed: number;
  waypoints: ReadonlyArray<readonly [number, number]>;
  emotes: readonly string[];
  initialEmoteDelay: number;
  emoteInterval: number;
}

// 8 Realistic Myanmar-Japan SSW Trainee Companions roaming Town 1 (Boutique, Leaderboard, Boulevards)
// Automatically fade out one-by-one as real WebSocket players join the room!
const AMBIENT_COMPANION_BLUEPRINTS: readonly CompanionBlueprint[] = [
  {
    id: 'comp_ko_kyaw',
    name: 'Ko Kyaw',
    level: 19,
    isPro: true,
    outfitId: 'sakura_shogun',
    hasBike: false,
    speed: 1.55,
    waypoints: [
      [10.2, 24.5],
      [11.4, 28.2],
      [8.2, 29.8],
      [7.6, 24.8],
    ],
    emotes: ['neon_boombox_dance', 'sakura_tornado', 'wave'],
    initialEmoteDelay: 3.5,
    emoteInterval: 18.0,
  },
  {
    id: 'comp_ma_su',
    name: 'Ma Su',
    level: 15,
    isPro: true,
    outfitId: 'celestial_kitsune',
    hasBike: false,
    speed: 1.5,
    waypoints: [
      [-8.5, 25.2],
      [-5.6, 29.0],
      [5.4, 29.5],
      [6.2, 24.0],
    ],
    emotes: ['huss_grind_flame', 'giant_mochi_summon', 'cheer'],
    initialEmoteDelay: 7.0,
    emoteInterval: 21.0,
  },
  {
    id: 'comp_zin_mar',
    name: 'Zin Mar',
    level: 16,
    isPro: true,
    outfitId: 'golden_sensei',
    hasBike: false,
    speed: 1.4,
    waypoints: [
      [-12.2, 27.6],
      [-11.8, 23.4],
      [-8.2, 23.8],
      [-9.0, 28.4],
    ],
    emotes: ['golden_torii', 'bow', 'wave'],
    initialEmoteDelay: 11.0,
    emoteInterval: 24.0,
  },
  {
    id: 'comp_htet_naing',
    name: 'Htet Naing',
    level: 12,
    isPro: false,
    outfitId: 'myanmar_longyi',
    hasBike: false,
    speed: 1.75,
    waypoints: [
      [-3.4, 26.0],
      [-3.4, 49.0],
      [3.4, 49.0],
      [3.4, 26.0],
    ],
    emotes: ['wave', 'thumbs_up', 'ganbatte_pump'],
    initialEmoteDelay: 5.5,
    emoteInterval: 17.0,
  },
  {
    id: 'comp_thura',
    name: 'Thura',
    level: 14,
    isPro: true,
    outfitId: 'cyber_neon_ramen',
    hasBike: true,
    speed: 5.2,
    waypoints: [
      [-42.0, 75.6],
      [42.0, 75.6],
      [42.0, 80.4],
      [-42.0, 80.4],
    ],
    emotes: ['lightning_kanji_slash', 'cheer'],
    initialEmoteDelay: 14.0,
    emoteInterval: 26.0,
  },
  {
    id: 'comp_ei_mon',
    name: 'Ei Mon',
    level: 10,
    isPro: false,
    outfitId: 'sakura_yukata',
    hasBike: false,
    speed: 1.45,
    waypoints: [
      [8.5, 45.0],
      [24.0, 45.0],
      [24.0, 51.5],
      [8.5, 51.5],
    ],
    emotes: ['tea_sip', 'wave', 'bow'],
    initialEmoteDelay: 9.0,
    emoteInterval: 20.0,
  },
  {
    id: 'comp_phyo_wai',
    name: 'Phyo Wai',
    level: 11,
    isPro: false,
    outfitId: 'kaigo_scrubs',
    hasBike: false,
    speed: 1.6,
    waypoints: [
      [-18.0, 72.5],
      [18.0, 72.5],
      [18.0, 84.5],
      [-18.0, 84.5],
    ],
    emotes: ['bow', 'thumbs_up', 'kanji_spin'],
    initialEmoteDelay: 12.0,
    emoteInterval: 22.0,
  },
  {
    id: 'comp_min_khant',
    name: 'Min Khant',
    level: 9,
    isPro: false,
    outfitId: 'ramen_happi',
    hasBike: true,
    speed: 4.6,
    waypoints: [
      [-26.0, 108.5],
      [26.0, 108.5],
      [26.0, 114.5],
      [-26.0, 114.5],
    ],
    emotes: ['ganbatte_pump', 'cheer'],
    initialEmoteDelay: 16.0,
    emoteInterval: 25.0,
  },
];

function createCompactBike(toonKit: ToonKit): { group: THREE.Group; geo: THREE.BufferGeometry } {
  const group = new THREE.Group();
  const v = new VoxelBuilder();
  v.box(0, 0.27, 0.54, 0.07, 0.5, 0.5, '#252934');
  v.box(0, 0.27, -0.46, 0.07, 0.5, 0.5, '#252934');
  v.box(0, 0.44, 0.04, 0.08, 0.09, 0.92, '#28C295');
  v.box(0, 0.68, 0.44, 0.08, 0.56, 0.08, '#28C295');
  v.box(0, 0.94, 0.42, 0.54, 0.07, 0.07, '#DCE3EC');
  v.box(0, 0.72, -0.14, 0.16, 0.08, 0.24, '#6A4228');
  v.box(0, 0.78, 0.66, 0.34, 0.24, 0.24, '#C89848');
  const mesh = v.mesh(toonKit, { outline: true, px: 1.3 });
  mesh.raycast = () => {};
  group.add(mesh);
  group.visible = false;
  return { group, geo: mesh.geometry };
}

function createNameplateSprite(name: string, level: number, isPro: boolean): {
  sprite: THREE.Sprite;
  tex: THREE.CanvasTexture;
  mat: THREE.SpriteMaterial;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 68;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Dark Kyoto pill backdrop
    ctx.fillStyle = isPro ? 'rgba(26, 22, 16, 0.88)' : 'rgba(15, 20, 32, 0.85)';
    ctx.beginPath();
    ctx.roundRect(10, 10, canvas.width - 20, canvas.height - 20, 24);
    ctx.fill();

    ctx.lineWidth = 3;
    ctx.strokeStyle = isPro ? '#F0B44C' : 'rgba(148, 178, 212, 0.55)';
    ctx.stroke();

    const safeName = name.slice(0, 16);
    const label = `${safeName} • LV ${level}`;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 22px "Plus Jakarta Sans", "Noto Sans Myanmar", sans-serif';
    ctx.fillStyle = '#F7F3EA';

    if (isPro) {
      // Small crisp PRO gold pill on the right
      const textWidth = Math.min(242, ctx.measureText(label).width);
      const centerShift = -26;
      ctx.fillText(label, canvas.width * 0.5 + centerShift, canvas.height * 0.5 + 1, 242);

      const badgeX = Math.min(canvas.width - 66, canvas.width * 0.5 + centerShift + textWidth * 0.5 + 10);
      ctx.fillStyle = '#F0B44C';
      ctx.beginPath();
      ctx.roundRect(badgeX, 20, 48, 26, 10);
      ctx.fill();

      ctx.font = '800 15px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = '#141722';
      ctx.fillText('PRO', badgeX + 24, 34);
    } else {
      ctx.fillText(label, canvas.width * 0.5, canvas.height * 0.5 + 1, 310);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.position.set(0, 1.82, 0);
  sprite.scale.set(1.75, 0.34, 1);
  sprite.raycast = () => {};
  return { sprite, tex, mat };
}

interface SocialAvatarActor {
  id: string;
  name: string;
  level: number;
  isPro: boolean;
  isCompanion: boolean;
  avatar: StudentAvatar;
  cosmetics: AvatarCosmeticController;
  bikeGroup: THREE.Group;
  bikeGeo: THREE.BufferGeometry;
  hitMesh: THREE.Mesh;
  hitGeo: THREE.BufferGeometry;
  hitMat: THREE.Material;
  nameplateSprite: THREE.Sprite;
  nameplateTex: THREE.CanvasTexture;
  nameplateMat: THREE.SpriteMaterial;
  curPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  curYaw: number;
  targetYaw: number;
  curSpeed: number;
  bikeActive: boolean;
  town: string;
  // Companion patrol fields
  blueprint?: CompanionBlueprint;
  wpIdx: number;
  wpPause: number;
  emoteCooldown: number;
  emoteCycleIdx: number;
  visible: boolean;
}

export class SocialMultiplayerWorld {
  public readonly rootGroup: THREE.Group;

  private readonly toonKit: ToonKit;
  private readonly getGroundY: (x: number, z: number) => number;
  private readonly callbacks: SocialWorldCallbacks;
  private readonly client: MultiplayerClient;

  private remoteActors = new Map<string, SocialAvatarActor>();
  private companions: SocialAvatarActor[] = [];

  private selfIdentity: SocialPlayerIdentity = {
    id: 'local_trainee',
    name: 'Kyoto Trainee',
    level: 1,
    isPro: false,
  };
  private selfOutfitId = 'starter_trainee';
  private roomCode: string = DEFAULT_ROOM_CODE;
  private isOnlineTown = false;
  private paused = false;
  private disposed = false;

  private lastOnlineStateSig = '';
  private lastDanceSig = '';
  private danceCheckCooldown = 0;

  constructor(
    toonKit: ToonKit,
    getGroundY: (x: number, z: number) => number,
    callbacks: SocialWorldCallbacks = {},
    initialRoomCode?: string,
  ) {
    this.toonKit = toonKit;
    this.getGroundY = getGroundY;
    this.callbacks = callbacks;
    this.roomCode = normalizeRoomCode(initialRoomCode ?? DEFAULT_ROOM_CODE);

    this.rootGroup = new THREE.Group();
    this.rootGroup.name = 'KaigoPassSocialWorld';
    this.rootGroup.visible = false; // Starts 100% hidden & offline in Town 0!

    this.client = new MultiplayerClient({
      onStatusChange: () => {
        this.emitOnlineState();
      },
      onPeersChange: (peers) => {
        this.syncRemotePeers(peers);
        this.updateCompanionVisibility();
        this.emitOnlineState();
      },
      onRemoteEmote: (playerId, emoteId) => {
        const actor = this.remoteActors.get(playerId);
        if (actor) {
          actor.cosmetics.triggerEmote(emoteId);
        }
      },
      onRemoteOutfit: (playerId, outfitId) => {
        const actor = this.remoteActors.get(playerId);
        if (actor) {
          actor.cosmetics.applyOutfit(outfitId);
        }
      },
      onDuelEvent: (evt) => {
        if (evt.t === 'trophy') {
          const winnerActor = this.remoteActors.get(evt.winnerId);
          if (winnerActor) winnerActor.cosmetics.triggerVictoryTrophy();
        }
        this.callbacks.onDuelEvent?.(evt);
      },
    });

    this.initAmbientCompanions();
  }

  private createActor(opts: {
    id: string;
    name: string;
    level: number;
    isPro: boolean;
    outfitId: string;
    isCompanion: boolean;
    startX: number;
    startZ: number;
    blueprint?: CompanionBlueprint;
  }): SocialAvatarActor {
    const avatar = createStudentAvatar(this.toonKit);
    const cosmetics = createAvatarCosmeticController(avatar.root, this.toonKit, {
      bubbleOffsetY: 2.34,
      initialOutfitId: opts.outfitId,
    });

    const bike = createCompactBike(this.toonKit);
    avatar.root.add(bike.group);

    const hitGeo = new THREE.BoxGeometry(1.1, 1.85, 1.1);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.position.set(0, 0.92, 0);
    hitMesh.userData.socialPlayerId = opts.id;
    avatar.root.add(hitMesh);

    const np = createNameplateSprite(opts.name, opts.level, opts.isPro);
    avatar.root.add(np.sprite);

    const sy = this.getGroundY(opts.startX, opts.startZ);
    avatar.root.position.set(opts.startX, sy, opts.startZ);
    this.rootGroup.add(avatar.root);

    return {
      id: opts.id,
      name: opts.name,
      level: opts.level,
      isPro: opts.isPro,
      isCompanion: opts.isCompanion,
      avatar,
      cosmetics,
      bikeGroup: bike.group,
      bikeGeo: bike.geo,
      hitMesh,
      hitGeo,
      hitMat,
      nameplateSprite: np.sprite,
      nameplateTex: np.tex,
      nameplateMat: np.mat,
      curPos: new THREE.Vector3(opts.startX, sy, opts.startZ),
      targetPos: new THREE.Vector3(opts.startX, sy, opts.startZ),
      curYaw: 0,
      targetYaw: 0,
      curSpeed: 0,
      bikeActive: Boolean(opts.blueprint?.hasBike),
      town: 'town1',
      blueprint: opts.blueprint,
      wpIdx: 0,
      wpPause: 0,
      emoteCooldown: opts.blueprint?.initialEmoteDelay ?? 8,
      emoteCycleIdx: 0,
      visible: true,
    };
  }

  private disposeActor(actor: SocialAvatarActor): void {
    this.rootGroup.remove(actor.avatar.root);
    actor.cosmetics.dispose();
    actor.avatar.dispose();
    actor.bikeGeo.dispose();
    actor.hitGeo.dispose();
    actor.hitMat.dispose();
    actor.nameplateTex.dispose();
    actor.nameplateMat.dispose();
  }

  private initAmbientCompanions(): void {
    for (const bp of AMBIENT_COMPANION_BLUEPRINTS) {
      const [sx, sz] = bp.waypoints[0];
      const actor = this.createActor({
        id: bp.id,
        name: bp.name,
        level: bp.level,
        isPro: bp.isPro,
        outfitId: bp.outfitId,
        isCompanion: true,
        startX: sx,
        startZ: sz,
        blueprint: bp,
      });
      actor.bikeGroup.visible = bp.hasBike;
      this.companions.push(actor);
    }
    this.updateCompanionVisibility();
  }

  private syncRemotePeers(peers: RemotePlayerState[]): void {
    const aliveIds = new Set<string>();
    for (const peer of peers) {
      aliveIds.add(peer.id);
      let actor = this.remoteActors.get(peer.id);
      if (!actor) {
        actor = this.createActor({
          id: peer.id,
          name: peer.name,
          level: peer.level,
          isPro: peer.isPro,
          outfitId: peer.outfitId,
          isCompanion: false,
          startX: peer.x,
          startZ: peer.z,
        });
        this.remoteActors.set(peer.id, actor);
      }
      actor.targetPos.set(peer.x, peer.y, peer.z);
      actor.targetYaw = peer.yaw;
      actor.curSpeed = peer.spd;
      actor.bikeActive = peer.bike;
      actor.bikeGroup.visible = peer.bike;
      actor.town = peer.town;
      if (actor.cosmetics.getOutfitId() !== peer.outfitId) {
        actor.cosmetics.applyOutfit(peer.outfitId);
      }
    }

    for (const [id, actor] of Array.from(this.remoteActors.entries())) {
      if (!aliveIds.has(id)) {
        this.disposeActor(actor);
        this.remoteActors.delete(id);
      }
    }
  }

  private updateCompanionVisibility(): void {
    const desiredCount = this.isOnlineTown ? Math.max(0, 8 - this.remoteActors.size) : 0;
    for (let i = 0; i < this.companions.length; i += 1) {
      const c = this.companions[i];
      const shouldShow = i < desiredCount;
      c.visible = shouldShow;
      c.avatar.root.visible = shouldShow;
      if (!shouldShow) {
        c.cosmetics.stopEmote();
      }
    }
  }

  private emitOnlineState(): void {
    const realPeerCount = this.isOnlineTown ? this.remoteActors.size : 0;
    const ambientCount = this.isOnlineTown ? Math.max(0, 8 - realPeerCount) : 0;
    const state: OnlineMultiplayerState = {
      status: this.isOnlineTown ? this.client.getStatus() : 'offline',
      roomCode: this.roomCode,
      realPeerCount,
      ambientCount,
      totalVisibleCount: this.isOnlineTown ? 1 + realPeerCount + ambientCount : 0,
      inOnlineWorld: this.isOnlineTown,
    };
    const sig = `${state.status}|${state.roomCode}|${state.realPeerCount}|${state.ambientCount}|${state.inOnlineWorld ? 1 : 0}`;
    if (sig !== this.lastOnlineStateSig) {
      this.lastOnlineStateSig = sig;
      this.callbacks.onOnlineStateChange?.(state);
    }
  }

  // ==========================================================================
  // Public Control API
  // ==========================================================================
  public setSelfIdentity(identity: SocialPlayerIdentity, outfitId: string): void {
    this.selfIdentity = { ...identity };
    this.selfOutfitId = outfitId;
    this.client.updateSelfInfo({
      id: identity.id,
      name: identity.name,
      level: identity.level,
      isPro: identity.isPro,
      outfitId,
    });
  }

  public setSelfOutfit(outfitId: string): void {
    if (this.selfOutfitId === outfitId) return;
    this.selfOutfitId = outfitId;
    if (this.isOnlineTown) {
      this.client.sendOutfit(outfitId);
    }
  }

  public setRoomCode(roomCode: string): void {
    const next = normalizeRoomCode(roomCode);
    if (next === this.roomCode) return;
    this.roomCode = next;
    if (this.isOnlineTown && !this.disposed) {
      this.connectClient();
    } else {
      this.emitOnlineState();
    }
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    this.rootGroup.visible = !paused && this.isOnlineTown;
  }

  public setActiveTown(town: TownId, playerX: number, playerY: number, playerZ: number, playerYaw: number): void {
    const shouldBeOnline = town !== 'town0';
    if (shouldBeOnline === this.isOnlineTown) return;

    this.isOnlineTown = shouldBeOnline;
    this.rootGroup.visible = shouldBeOnline && !this.paused;
    this.updateCompanionVisibility();

    if (shouldBeOnline) {
      this.connectClient(playerX, playerY, playerZ, playerYaw, town);
    } else {
      this.client.disconnect();
      this.syncRemotePeers([]);
      if (this.lastDanceSig !== '') {
        this.lastDanceSig = '';
        this.callbacks.onJoinableDanceChange?.(null);
      }
    }
    this.emitOnlineState();
  }

  private connectClient(x = 0, y = 0, z = 24, yaw = 0, town = 'town1'): void {
    const selfInfo: MultiplayerSelfInfo = {
      id: this.selfIdentity.id,
      name: this.selfIdentity.name,
      level: this.selfIdentity.level,
      isPro: this.selfIdentity.isPro,
      outfitId: this.selfOutfitId,
      x,
      y,
      z,
      yaw,
      town,
    };
    this.client.connect(this.roomCode, selfInfo);
  }

  public sendEmote(emoteId: string): void {
    if (this.isOnlineTown) {
      this.client.sendEmote(emoteId);
    }
  }

  public sendDuelInvite(targetId: string, duelId: string, seed: number): void {
    if (this.isOnlineTown && !targetId.startsWith('comp_')) {
      this.client.sendDuelInvite(targetId, duelId, seed);
    }
  }

  public sendDuelAccept(duelId: string): void {
    if (this.isOnlineTown) {
      this.client.sendDuelAccept(duelId);
    }
  }

  public sendDuelScore(duelId: string, score: number, done: boolean): void {
    if (this.isOnlineTown) {
      this.client.sendDuelScore(duelId, score, done);
    }
  }

  public sendTrophy(winnerId: string): void {
    if (this.isOnlineTown) {
      this.client.sendTrophy(winnerId);
    }
  }

  public getHitMeshes(): THREE.Object3D[] {
    if (!this.isOnlineTown || this.paused) return [];
    const out: THREE.Object3D[] = [];
    for (const actor of this.remoteActors.values()) {
      if (actor.avatar.root.visible) out.push(actor.hitMesh);
    }
    for (const comp of this.companions) {
      if (comp.visible && comp.avatar.root.visible) out.push(comp.hitMesh);
    }
    return out;
  }

  public getSocialTargetById(playerId: string): SocialPlayerTarget | null {
    const remote = this.remoteActors.get(playerId);
    if (remote) {
      return {
        id: remote.id,
        name: remote.name,
        level: remote.level,
        isPro: remote.isPro,
        outfitId: remote.cosmetics.getOutfitId(),
        isCompanion: false,
        isDancing: remote.cosmetics.isHostingJoinableDance(),
        activeEmoteId: remote.cosmetics.getActiveEmoteId(),
      };
    }
    const comp = this.companions.find((c) => c.id === playerId && c.visible);
    if (comp) {
      return {
        id: comp.id,
        name: comp.name,
        level: comp.level,
        isPro: comp.isPro,
        outfitId: comp.cosmetics.getOutfitId(),
        isCompanion: true,
        isDancing: comp.cosmetics.isHostingJoinableDance(),
        activeEmoteId: comp.cosmetics.getActiveEmoteId(),
      };
    }
    return null;
  }

  public getOnlineState(): OnlineMultiplayerState {
    const realPeerCount = this.isOnlineTown ? this.remoteActors.size : 0;
    const ambientCount = this.isOnlineTown ? Math.max(0, 8 - realPeerCount) : 0;
    return {
      status: this.isOnlineTown ? this.client.getStatus() : 'offline',
      roomCode: this.roomCode,
      realPeerCount,
      ambientCount,
      totalVisibleCount: this.isOnlineTown ? 1 + realPeerCount + ambientCount : 0,
      inOnlineWorld: this.isOnlineTown,
    };
  }

  // ==========================================================================
  // Per-Frame Update (Remote Interpolation, Living Companions & Joinable Dance)
  // ==========================================================================
  public update(
    dt: number,
    t: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    playerYaw: number,
    playerSpeed: number,
    playerOnBike: boolean,
    currentTown: TownId,
  ): void {
    if (this.disposed) return;

    this.setActiveTown(currentTown, playerX, playerY, playerZ, playerYaw);
    if (!this.isOnlineTown || this.paused) return;

    // 1. Broadcast local player transform (idle-zero <= 8Hz inside MultiplayerClient!)
    this.client.sendMove(playerX, playerY, playerZ, playerYaw, playerSpeed, playerOnBike, currentTown);

    // 2. Smoothly interpolate real WebSocket remote players
    for (const actor of this.remoteActors.values()) {
      actor.curPos.x = THREE.MathUtils.damp(actor.curPos.x, actor.targetPos.x, 9.5, dt);
      actor.curPos.y = THREE.MathUtils.damp(actor.curPos.y, actor.targetPos.y, 9.5, dt);
      actor.curPos.z = THREE.MathUtils.damp(actor.curPos.z, actor.targetPos.z, 9.5, dt);

      let diff = actor.targetYaw - actor.curYaw;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      actor.curYaw += diff * (1 - Math.exp(-dt * 10));

      actor.avatar.root.position.set(
        actor.curPos.x,
        actor.curPos.y + (actor.bikeActive ? 0.16 : 0),
        actor.curPos.z,
      );
      actor.avatar.root.rotation.y = actor.curYaw;
      actor.avatar.update(dt, actor.bikeActive ? actor.curSpeed * 0.45 : actor.curSpeed, t);
      actor.cosmetics.update(dt, t, actor.curSpeed);
    }

    // 3. Animate Auto-Scaled Living Ambient Companions
    for (let i = 0; i < this.companions.length; i += 1) {
      const c = this.companions[i];
      if (!c.visible || !c.blueprint) continue;

      const bp = c.blueprint;
      const activeEmoteId = c.cosmetics.getActiveEmoteId();
      const distToPlayer = Math.hypot(playerX - c.curPos.x, playerZ - c.curPos.z);

      c.emoteCooldown -= dt;
      if (!activeEmoteId && c.emoteCooldown <= 0 && !bp.hasBike) {
        const nextEmote = bp.emotes[c.emoteCycleIdx % bp.emotes.length];
        c.emoteCycleIdx += 1;
        c.emoteCooldown = bp.emoteInterval;
        c.cosmetics.triggerEmote(nextEmote);
      } else if (!activeEmoteId && bp.hasBike && c.emoteCooldown <= 0) {
        c.emoteCooldown = bp.emoteInterval;
      }

      let moveSpeed = 0;
      if (activeEmoteId && !bp.hasBike) {
        // Face gently toward player while emoting/dancing!
        if (distToPlayer < 12) {
          c.targetYaw = Math.atan2(playerX - c.curPos.x, playerZ - c.curPos.z);
        }
      } else if (!bp.hasBike && distToPlayer < 3.4) {
        // Pause politely & turn toward player when player walks close!
        c.targetYaw = Math.atan2(playerX - c.curPos.x, playerZ - c.curPos.z);
        if (!activeEmoteId && c.emoteCooldown > 4.0) {
          c.emoteCooldown = 2.0;
        }
      } else if (c.wpPause > 0) {
        c.wpPause -= dt;
      } else {
        const [wx, wz] = bp.waypoints[c.wpIdx];
        const dx = wx - c.curPos.x;
        const dz = wz - c.curPos.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.35) {
          c.wpIdx = (c.wpIdx + 1) % bp.waypoints.length;
          c.wpPause = bp.hasBike ? 0.15 : 1.8 + (i % 3) * 0.7;
        } else {
          const step = Math.min(d, bp.speed * dt);
          c.curPos.x += (dx / d) * step;
          c.curPos.z += (dz / d) * step;
          c.curPos.y = this.getGroundY(c.curPos.x, c.curPos.z);
          c.targetYaw = Math.atan2(dx, dz);
          moveSpeed = bp.speed;
        }
      }

      let diff = c.targetYaw - c.curYaw;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      c.curYaw += diff * (1 - Math.exp(-dt * 8));

      c.curSpeed = moveSpeed;
      c.avatar.root.position.set(
        c.curPos.x,
        c.curPos.y + (c.bikeActive ? 0.16 : 0),
        c.curPos.z,
      );
      c.avatar.root.rotation.y = c.curYaw;
      c.avatar.update(dt, c.bikeActive ? moveSpeed * 0.45 : moveSpeed, t + i * 0.7);
      c.cosmetics.update(dt, t + i * 0.7, moveSpeed);
    }

    // 4. Detect Nearby Joinable Neon Boombox Dance within 8.0m (~5Hz)
    this.danceCheckCooldown -= dt;
    if (this.danceCheckCooldown <= 0) {
      this.danceCheckCooldown = 0.2;
      let bestDance: JoinableDancePrompt | null = null;
      let bestDist = 8.0;

      const checkActor = (actor: SocialAvatarActor) => {
        if (!actor.visible || !actor.cosmetics.isHostingJoinableDance()) return;
        const d = Math.hypot(playerX - actor.curPos.x, playerZ - actor.curPos.z);
        if (d < bestDist) {
          bestDist = d;
          bestDance = {
            hostId: actor.id,
            hostName: actor.name,
            emoteId: actor.cosmetics.getActiveEmoteId() ?? 'neon_boombox_dance',
            distanceMeters: Number(d.toFixed(1)),
          };
        }
      };

      for (const actor of this.remoteActors.values()) checkActor(actor);
      for (const comp of this.companions) checkActor(comp);

      const sig = bestDance ? `${(bestDance as JoinableDancePrompt).hostId}|${(bestDance as JoinableDancePrompt).emoteId}` : '';
      if (sig !== this.lastDanceSig) {
        this.lastDanceSig = sig;
        this.callbacks.onJoinableDanceChange?.(bestDance);
      }
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.client.disconnect();
    for (const actor of this.remoteActors.values()) {
      this.disposeActor(actor);
    }
    this.remoteActors.clear();
    for (const comp of this.companions) {
      this.disposeActor(comp);
    }
    this.companions = [];
  }
}
