// KaigoPass AI — Live Free-Plan Multiplayer Peers + Human-Like Living Virtual Players
// - Town 0 = 100% OFFLINE (WebSocket disconnected, 0 server requests, all social avatars hidden!)
// - Towns 1-5 = LIVE ONLINE (Cloudflare DO WebSocket + auto-scaled virtual players = max(0, 8 - realPeers))
// - Human-Like Virtual Player AI:
//   * Exact real player speeds: WALK 4.7 m/s, SPRINT 7.4 m/s, BIKE 10.6 m/s with smooth accel/braking!
//   * Curved quadratic-Bezier paths + sinusoidal thumb-joystick drift + whisker obstacle/canal avoidance
//   * Dynamic bike mounting/dismounting, playful sprint hops, camera look-around pauses
//   * Live Style Boutique outfit changes, reactive emote mirroring & Neon Boombox sync-dancing
//   * Bot-to-bot plaza hangouts & mock 1v1 SSW Quiz Duels with 3D Victory Trophy bursts
//   * Natural login/logout rotation from the 112-player Kyoto leaderboard roster + Pro-town roamers
//   * Zero per-frame allocations & distance-gated thermal-safe animation updates!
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
  OUTFIT_CATALOG,
  TOWN1_BOUTIQUE_POS,
} from './cosmeticsCatalog';
import { SEEDED_LEADERBOARD_PLAYERS } from './leaderboardSeed';
import {
  DEFAULT_ROOM_CODE,
  MultiplayerClient,
  normalizeRoomCode,
  type ChatMessageEvent,
  type DuelEvent,
  type MultiplayerSelfInfo,
  type MultiplayerStatus,
  type RemotePlayerState,
} from './multiplayerClient';
import type { OpenWorldTownId, TownId } from './worldTypes';

export type { ChatMessageEvent };

export interface SocialPlayerIdentity {
  id: string;
  name: string;
  level: number;
  isPro: boolean;
}

export interface RemotePeerSummary {
  id: string;
  name: string;
  level: number;
  isPro: boolean;
  x: number;
  z: number;
  town: string;
}

export interface OnlineMultiplayerState {
  status: MultiplayerStatus;
  roomCode: string;
  realPeerCount: number;
  ambientCount: number;
  totalVisibleCount: number;
  inOnlineWorld: boolean;
  realPeers: RemotePeerSummary[];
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

export interface NearbySocialPrompt {
  target: SocialPlayerTarget;
  distanceMeters: number;
}

export interface PlayerChatBubbleHandle {
  showMessage: (text: string) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

export interface SocialWorldCallbacks {
  onOnlineStateChange?: (state: OnlineMultiplayerState) => void;
  onJoinableDanceChange?: (dance: JoinableDancePrompt | null) => void;
  onNearbySocialTargetChange?: (nearby: NearbySocialPrompt | null) => void;
  onRemoteChat?: (msg: ChatMessageEvent) => void;
  onDuelEvent?: (evt: DuelEvent) => void;
}

export interface SocialWorldOptions {
  roomCode?: string;
  isPointBlocked?: (x: number, z: number, radius?: number) => boolean;
}

// Match real player speeds in KaigoWorld3D.tsx!
const HUMAN_WALK_SPEED = 4.7;
const HUMAN_SPRINT_SPEED = 7.4;
const HUMAN_BIKE_SPEED = 10.6;

type CompanionGait = 'walk' | 'sprint' | 'bike';
type CompanionActivity =
  | 'roam'
  | 'idle_look'
  | 'boutique_shop'
  | 'emote_react'
  | 'join_player_dance'
  | 'bot_hangout';

interface NavNode {
  x: number;
  z: number;
  neighbors: readonly number[];
  tag?: 'boutique' | 'leaderboard' | 'bridge' | 'plaza' | 'park';
}

// Connected Town 1 Road & Plaza Graph (crosses Kamo Canal ONLY over the 3 bridges: nodes 9, 10, 11!)
const TOWN1_NAV_GRAPH: readonly NavNode[] = [
  /*  0 */ { x: 0.0, z: 25.8, neighbors: [1, 2, 3], tag: 'plaza' }, // North Entrance Grand Blvd
  /*  1 */ { x: 12.6, z: 25.4, neighbors: [0, 5, 19], tag: 'boutique' }, // Style Boutique Forecourt
  /*  2 */ { x: -12.4, z: 25.4, neighbors: [0, 4, 18], tag: 'leaderboard' }, // Sky Leaderboard Plaza
  /*  3 */ { x: 0.0, z: 38.5, neighbors: [0, 4, 5, 6] }, // Grand Blvd North
  /*  4 */ { x: -10.5, z: 42.5, neighbors: [2, 3, 7] }, // Aung's Apt Avenue
  /*  5 */ { x: 10.5, z: 42.5, neighbors: [1, 3, 8] }, // Konbini Sidewalk Plaza
  /*  6 */ { x: 0.0, z: 51.0, neighbors: [3, 7, 8, 9], tag: 'plaza' }, // Central Bridge North Approach
  /*  7 */ { x: -32.0, z: 51.0, neighbors: [4, 6, 10, 18] }, // West Bridge North Approach
  /*  8 */ { x: 32.0, z: 51.0, neighbors: [5, 6, 11, 19] }, // East Bridge North Approach
  /*  9 */ { x: 0.0, z: 62.0, neighbors: [6, 12], tag: 'bridge' }, // Central Arched Bridge
  /* 10 */ { x: -32.0, z: 62.0, neighbors: [7, 13], tag: 'bridge' }, // West Canal Bridge
  /* 11 */ { x: 32.0, z: 62.0, neighbors: [8, 14], tag: 'bridge' }, // East Canal Bridge
  /* 12 */ { x: 0.0, z: 73.5, neighbors: [9, 13, 14, 15], tag: 'plaza' }, // Central Bridge South Landing
  /* 13 */ { x: -32.0, z: 77.5, neighbors: [10, 12, 17] }, // West Riverside Blvd
  /* 14 */ { x: 32.0, z: 77.5, neighbors: [11, 12, 16] }, // East Clinic Avenue
  /* 15 */ { x: 0.0, z: 91.5, neighbors: [12, 16, 17], tag: 'plaza' }, // Sakura Fountain Plaza
  /* 16 */ { x: 20.0, z: 108.5, neighbors: [14, 15, 17] }, // Town 1 Bus Terminal Street
  /* 17 */ { x: -22.0, z: 108.5, neighbors: [13, 15, 16] }, // South Basketball Park Street
  /* 18 */ { x: -36.0, z: 12.0, neighbors: [2, 7], tag: 'park' }, // NW Sakura Park Wing
  /* 19 */ { x: 36.0, z: 12.0, neighbors: [1, 8], tag: 'park' }, // NE Morning Market Wing
];

// Safe open road networks in Pro Towns (Towns 2-5) so visiting Pro districts also feels alive!
const PRO_TOWN_GRAPHS: Readonly<Record<Exclude<OpenWorldTownId, 'town1'>, readonly NavNode[]>> = {
  town2: [
    { x: 82, z: 78, neighbors: [1, 2], tag: 'plaza' },
    { x: 118, z: 78, neighbors: [0, 2, 3], tag: 'plaza' },
    { x: 118, z: 48, neighbors: [0, 1, 3] },
    { x: 162, z: 78, neighbors: [1, 2, 4] },
    { x: 225, z: 78, neighbors: [3, 5], tag: 'plaza' },
    { x: 268, z: 78, neighbors: [4, 3], tag: 'plaza' },
  ],
  town3: [
    { x: -82, z: 78, neighbors: [1, 2], tag: 'plaza' },
    { x: -116, z: 86, neighbors: [0, 2, 3], tag: 'plaza' },
    { x: -116, z: 42, neighbors: [0, 1, 3] },
    { x: -165, z: 78, neighbors: [1, 2, 4] },
    { x: -210, z: 110, neighbors: [3, 1], tag: 'park' },
  ],
  town4: [
    { x: 0, z: 156, neighbors: [1, 2, 3], tag: 'plaza' },
    { x: 24, z: 168, neighbors: [0, 3, 4] },
    { x: -26, z: 168, neighbors: [0, 3, 5] },
    { x: 0, z: 214, neighbors: [0, 1, 2, 4, 5], tag: 'plaza' },
    { x: 32, z: 238, neighbors: [1, 3, 5] },
    { x: -32, z: 238, neighbors: [2, 3, 4] },
  ],
  town5: [
    { x: 84, z: 198, neighbors: [1, 2], tag: 'plaza' },
    { x: 118, z: 198, neighbors: [0, 2, 3] },
    { x: 102, z: 170, neighbors: [0, 1, 3] },
    { x: 140, z: 214, neighbors: [1, 2], tag: 'plaza' },
  ],
};

interface CompanionPersonality {
  id: string;
  name: string;
  level: number;
  isPro: boolean;
  outfitId: string;
  startNode: number;
  bikeAffinity: number; // 0..1 chance to hop on Mamachari bike for long stretches
  sprintAffinity: number; // 0..1 chance to sprint vs jog/walk
  hopAffinity: number; // 0..1 playful jumping frequency while sprinting
  emotes: readonly string[];
  shopperChance: number; // probability to visit Style Boutique and swap outfits live
}

const INITIAL_COMPANION_ROSTER: readonly CompanionPersonality[] = [
  {
    id: 'comp_ko_kyaw',
    name: 'Ko Kyaw Min',
    level: 21,
    isPro: true,
    outfitId: 'sakura_shogun',
    startNode: 1,
    bikeAffinity: 0.35,
    sprintAffinity: 0.78,
    hopAffinity: 0.55,
    emotes: ['neon_boombox_dance', 'sakura_tornado', 'wave', 'cheer'],
    shopperChance: 0.6,
  },
  {
    id: 'comp_ma_su',
    name: 'Ma Su Myat',
    level: 17,
    isPro: true,
    outfitId: 'celestial_kitsune',
    startNode: 0,
    bikeAffinity: 0.4,
    sprintAffinity: 0.72,
    hopAffinity: 0.65,
    emotes: ['huss_grind_flame', 'giant_mochi_summon', 'cheer', 'wave'],
    shopperChance: 0.75,
  },
  {
    id: 'comp_zin_mar',
    name: 'Zin Mar',
    level: 16,
    isPro: true,
    outfitId: 'golden_sensei',
    startNode: 2,
    bikeAffinity: 0.3,
    sprintAffinity: 0.65,
    hopAffinity: 0.35,
    emotes: ['golden_torii', 'bow', 'wave', 'thumbs_up'],
    shopperChance: 0.55,
  },
  {
    id: 'comp_htet_naing',
    name: 'Htet Naing',
    level: 13,
    isPro: false,
    outfitId: 'myanmar_longyi',
    startNode: 3,
    bikeAffinity: 0.52,
    sprintAffinity: 0.85,
    hopAffinity: 0.7,
    emotes: ['wave', 'thumbs_up', 'ganbatte_pump', 'cheer'],
    shopperChance: 0.4,
  },
  {
    id: 'comp_thura',
    name: 'Thura Aung',
    level: 15,
    isPro: true,
    outfitId: 'cyber_neon_ramen',
    startNode: 6,
    bikeAffinity: 0.78,
    sprintAffinity: 0.88,
    hopAffinity: 0.6,
    emotes: ['lightning_kanji_slash', 'neon_boombox_dance', 'cheer'],
    shopperChance: 0.5,
  },
  {
    id: 'comp_ei_mon',
    name: 'Ei Mon',
    level: 11,
    isPro: false,
    outfitId: 'sakura_yukata',
    startNode: 5,
    bikeAffinity: 0.28,
    sprintAffinity: 0.58,
    hopAffinity: 0.45,
    emotes: ['tea_sip', 'wave', 'bow', 'cheer'],
    shopperChance: 0.8,
  },
  {
    id: 'comp_phyo_wai',
    name: 'Phyo Wai',
    level: 12,
    isPro: false,
    outfitId: 'kaigo_scrubs',
    startNode: 12,
    bikeAffinity: 0.58,
    sprintAffinity: 0.76,
    hopAffinity: 0.5,
    emotes: ['bow', 'thumbs_up', 'kanji_spin', 'wave'],
    shopperChance: 0.35,
  },
  {
    id: 'comp_min_khant',
    name: 'Min Khant',
    level: 10,
    isPro: false,
    outfitId: 'ramen_happi',
    startNode: 15,
    bikeAffinity: 0.74,
    sprintAffinity: 0.82,
    hopAffinity: 0.62,
    emotes: ['ganbatte_pump', 'cheer', 'wave'],
    shopperChance: 0.45,
  },
];

const FREE_AND_COIN_OUTFITS = OUTFIT_CATALOG.filter(
  (o) => o.tier === 'free' || o.tier === 'coins',
).map((o) => o.id);
const ALL_OUTFIT_IDS = OUTFIT_CATALOG.map((o) => o.id);

function wrapAngle(rad: number): number {
  if (!Number.isFinite(rad)) return 0;
  return Math.atan2(Math.sin(rad), Math.cos(rad));
}

function shortestSignedAngle(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

function sanitizeBubbleText(raw: string): string {
  return String(raw || '')
    .replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{FE0F}]/gu, '')
    .replace(/[\r\n\t]+/g, ' ')
    .normalize('NFC')
    .trim()
    .slice(0, 120);
}

function splitGraphemes(text: string): string[] {
  const Seg = (Intl as unknown as {
    Segmenter?: new (
      locales?: string,
      opts?: { granularity: 'grapheme' },
    ) => { segment: (s: string) => Iterable<{ segment: string }> };
  }).Segmenter;
  if (typeof Seg === 'function') {
    const segmenter = new Seg(undefined, { granularity: 'grapheme' });
    const out: string[] = [];
    for (const part of segmenter.segment(text)) {
      out.push(part.segment);
    }
    return out;
  }
  // Fallback keeping Myanmar combining marks & virama clusters intact
  return (
    text.match(
      /[\u1000-\u102A][\u102B-\u103E\u1056-\u1059\u105E-\u1060\u1062-\u1064\u1067-\u106D\u1071-\u1074\u1082-\u108D\u108F\u109A-\u109D]*(?:\u1039[\u1000-\u102A][\u102B-\u103E\u1056-\u1059\u105E-\u1060\u1062-\u1064\u1067-\u106D\u1071-\u1074\u1082-\u108D\u108F\u109A-\u109D]*)*|./gu,
    ) ?? [text]
  );
}

function wrapBubbleLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  if (ctx.measureText(text).width <= maxWidth) return [text];

  const lines: string[] = [];
  const words = text.split(' ').filter((w) => w.length > 0);
  let current = '';

  const pushChunkByGraphemes = (chunk: string) => {
    const clusters = splitGraphemes(chunk);
    for (const g of clusters) {
      const cand = current + g;
      if (current && ctx.measureText(cand).width > maxWidth) {
        lines.push(current);
        current = g;
        if (lines.length >= maxLines) return;
      } else {
        current = cand;
      }
    }
  };

  if (words.length <= 1) {
    pushChunkByGraphemes(text);
  } else {
    for (const word of words) {
      if (lines.length >= maxLines) break;
      const cand = current ? `${current} ${word}` : word;
      if (ctx.measureText(cand).width <= maxWidth) {
        current = cand;
      } else if (current) {
        lines.push(current);
        current = '';
        if (lines.length >= maxLines) break;
        if (ctx.measureText(word).width <= maxWidth) {
          current = word;
        } else {
          pushChunkByGraphemes(word);
        }
      } else {
        pushChunkByGraphemes(word);
      }
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  // Ellipsize last line cleanly if original text did not fully fit
  const joinedLen = lines.join('').replace(/\s+/g, '').length;
  const origLen = text.replace(/\s+/g, '').length;
  if (lines.length === maxLines && joinedLen < origLen) {
    const lastIdx = maxLines - 1;
    const clusters = splitGraphemes(lines[lastIdx]);
    while (clusters.length > 1 && ctx.measureText(`${clusters.join('')}...`).width > maxWidth) {
      clusters.pop();
    }
    lines[lastIdx] = `${clusters.join('').trimEnd()}...`;
  }

  return lines.slice(0, maxLines);
}

function drawChatBubbleCanvas(
  canvas: HTMLCanvasElement,
  text: string,
  isLiveAccent: boolean,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const boxX = 12;
  const boxY = 10;
  const boxW = w - 24;
  const boxH = 122;
  const radius = 26;
  const borderHex = isLiveAccent ? '#28C295' : '#F0B44C';

  // Rounded Kyoto dark-glass speech bubble
  const grad = ctx.createLinearGradient(0, boxY, w, boxY + boxH);
  if (isLiveAccent) {
    grad.addColorStop(0, 'rgba(9, 28, 25, 0.95)');
    grad.addColorStop(1, 'rgba(15, 36, 34, 0.95)');
  } else {
    grad.addColorStop(0, 'rgba(26, 20, 14, 0.95)');
    grad.addColorStop(1, 'rgba(34, 26, 18, 0.95)');
  }

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, radius);
  ctx.fill();

  ctx.lineWidth = 4;
  ctx.strokeStyle = borderHex;
  ctx.stroke();

  // Subtle top inner glass highlight
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(boxX + radius, boxY + 5);
  ctx.lineTo(boxX + boxW - radius, boxY + 5);
  ctx.stroke();

  // Pointer triangle at bottom center
  const tipX = w * 0.5;
  const baseY = boxY + boxH - 1;
  ctx.fillStyle = isLiveAccent ? 'rgba(12, 32, 29, 0.96)' : 'rgba(30, 23, 16, 0.96)';
  ctx.beginPath();
  ctx.moveTo(tipX - 14, baseY - 2);
  ctx.lineTo(tipX + 14, baseY - 2);
  ctx.lineTo(tipX, h - 7);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(tipX - 13, baseY + 1);
  ctx.lineTo(tipX, h - 7);
  ctx.lineTo(tipX + 13, baseY + 1);
  ctx.stroke();

  // Crisp 1-2 line Burmese / EN / JP typography (generous line-height >= 1.75 for zero clipping)
  const maxTextW = boxW - 44;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isLiveAccent ? '#F2FFF9' : '#FFF7E8';

  ctx.font = '700 28px "MM Padauk", "Plus Jakarta Sans", "Noto Sans JP", sans-serif';
  if (ctx.measureText(text).width <= maxTextW) {
    ctx.fillText(text, w * 0.5, boxY + boxH * 0.5 + 1, maxTextW);
    return;
  }

  ctx.font = '700 24px "MM Padauk", "Plus Jakarta Sans", "Noto Sans JP", sans-serif';
  const lines = wrapBubbleLines(ctx, text, maxTextW, 2);
  if (lines.length === 1) {
    ctx.fillText(lines[0], w * 0.5, boxY + boxH * 0.5 + 1, maxTextW);
  } else {
    ctx.fillText(lines[0], w * 0.5, boxY + 40, maxTextW);
    ctx.fillText(lines[1], w * 0.5, boxY + 84, maxTextW);
  }
}

export function createPlayerChatBubbleHelper(
  parentGroup: THREE.Group,
  isLiveAccent = true,
): PlayerChatBubbleHandle {
  const BASE_Y = 2.74;
  const BASE_SCALE_X = 2.4;
  const BASE_SCALE_Y = 0.75; // Exact 512:160 (3.2:1) aspect ratio
  const POP_IN_SEC = 0.22;
  const HOLD_SEC = 6.5;
  const FADE_OUT_SEC = 0.55;
  const TOTAL_SEC = HOLD_SEC + FADE_OUT_SEC;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    toneMapped: false,
  });

  const sprite = new THREE.Sprite(mat);
  sprite.position.set(0, BASE_Y, 0);
  sprite.scale.set(BASE_SCALE_X, BASE_SCALE_Y, 1);
  sprite.visible = false;
  sprite.renderOrder = 20;
  sprite.raycast = () => {};
  parentGroup.add(sprite);

  let active = false;
  let elapsed = 0;
  let disposed = false;

  return {
    showMessage(text: string) {
      if (disposed) return;
      const clean = sanitizeBubbleText(text);
      if (!clean) return;
      drawChatBubbleCanvas(canvas, clean, isLiveAccent);
      tex.needsUpdate = true;
      active = true;
      elapsed = 0;
      sprite.visible = true;
      mat.opacity = 1;
      sprite.position.y = BASE_Y;
      sprite.scale.set(BASE_SCALE_X * 0.35, BASE_SCALE_Y * 0.35, 1);
    },
    update(dt: number) {
      if (disposed || !active) return;
      elapsed += Math.max(0, Math.min(dt, 0.1));
      if (elapsed >= TOTAL_SEC) {
        active = false;
        sprite.visible = false;
        mat.opacity = 0;
        return;
      }

      let scaleMul = 1;
      let alpha = 1;
      let liftY = Math.sin(elapsed * 3.0) * 0.025;

      if (elapsed < POP_IN_SEC) {
        const p = elapsed / POP_IN_SEC;
        // Crisp overshoot pop-in curve: 0.35 -> 1.08 -> 1.0
        scaleMul = p < 0.7 ? 0.35 + (p / 0.7) * 0.73 : 1.08 - ((p - 0.7) / 0.3) * 0.08;
        alpha = Math.min(1, p * 2.5);
      } else if (elapsed > HOLD_SEC) {
        const fp = (elapsed - HOLD_SEC) / FADE_OUT_SEC;
        alpha = Math.max(0, 1 - fp);
        scaleMul = 1 - fp * 0.08;
        liftY += fp * 0.12;
      }

      mat.opacity = alpha;
      sprite.position.y = BASE_Y + liftY;
      sprite.scale.set(BASE_SCALE_X * scaleMul, BASE_SCALE_Y * scaleMul, 1);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      active = false;
      parentGroup.remove(sprite);
      tex.dispose();
      mat.dispose();
    },
  };
}

function createCompactBike(toonKit: ToonKit): { group: THREE.Group; geo: THREE.BufferGeometry } {
  const group = new THREE.Group();
  const v = new VoxelBuilder();
  // +Z is forward matching createStudentAvatar (face/eyes on +Z, backpack on -Z)
  v.box(0, 0.27, 0.54, 0.07, 0.5, 0.5, '#252934'); // front wheel (+Z)
  v.box(0, 0.27, -0.46, 0.07, 0.5, 0.5, '#252934'); // rear wheel (-Z)
  v.box(0, 0.44, 0.04, 0.08, 0.09, 0.92, '#28C295'); // main frame
  v.box(0, 0.68, 0.44, 0.08, 0.56, 0.08, '#28C295'); // front fork/stem (+Z)
  v.box(0, 0.94, 0.42, 0.54, 0.07, 0.07, '#DCE3EC'); // handlebars (+Z)
  v.box(0, 0.72, -0.14, 0.16, 0.08, 0.24, '#6A4228'); // saddle (-Z)
  v.box(0, 0.78, 0.66, 0.34, 0.24, 0.24, '#C89848'); // front basket (+Z)
  const mesh = v.mesh(toonKit, { outline: true, px: 1.3 });
  mesh.raycast = () => {};
  group.add(mesh);
  group.visible = false;
  return { group, geo: mesh.geometry };
}

function drawNameplateCanvas(
  canvas: HTMLCanvasElement,
  name: string,
  level: number,
  isPro: boolean,
  isRealPeer = false,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = isRealPeer
    ? 'rgba(10, 32, 26, 0.94)'
    : isPro
      ? 'rgba(26, 22, 16, 0.88)'
      : 'rgba(15, 20, 32, 0.85)';
  ctx.beginPath();
  ctx.roundRect(10, 10, canvas.width - 20, canvas.height - 20, 24);
  ctx.fill();

  ctx.lineWidth = isRealPeer ? 4 : 3;
  ctx.strokeStyle = isRealPeer ? '#28C295' : isPro ? '#F0B44C' : 'rgba(148, 178, 212, 0.55)';
  ctx.stroke();

  const safeName = name.slice(0, 15);
  const label = `${safeName} • LV ${level}`;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 22px "Plus Jakarta Sans", "Noto Sans Myanmar", sans-serif';
  ctx.fillStyle = isRealPeer ? '#E6FFF6' : '#F7F3EA';

  if (isRealPeer) {
    const textWidth = Math.min(232, ctx.measureText(label).width);
    const centerShift = -30;
    ctx.fillText(label, canvas.width * 0.5 + centerShift, canvas.height * 0.5 + 1, 232);

    const badgeX = Math.min(canvas.width - 74, canvas.width * 0.5 + centerShift + textWidth * 0.5 + 10);
    ctx.fillStyle = '#28C295';
    ctx.beginPath();
    ctx.roundRect(badgeX, 20, 56, 26, 10);
    ctx.fill();

    ctx.font = '800 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#071C15';
    ctx.fillText('LIVE', badgeX + 28, 34);
  } else if (isPro) {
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

function createNameplateSprite(name: string, level: number, isPro: boolean, isRealPeer = false): {
  canvas: HTMLCanvasElement;
  sprite: THREE.Sprite;
  tex: THREE.CanvasTexture;
  mat: THREE.SpriteMaterial;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 68;
  drawNameplateCanvas(canvas, name, level, isPro, isRealPeer);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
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
  return { canvas, sprite, tex, mat };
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
  nameplateCanvas: HTMLCanvasElement;
  nameplateSprite: THREE.Sprite;
  nameplateTex: THREE.CanvasTexture;
  nameplateMat: THREE.SpriteMaterial;
  chatBubble?: PlayerChatBubbleHandle;
  lastChatText?: string;
  lastChatUntilMs?: number;
  liveRingGeo?: THREE.BufferGeometry;
  liveRingMat?: THREE.Material;
  curPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  prevTargetX: number;
  prevTargetZ: number;
  lastRawPeerYaw: number;
  velX: number;
  velZ: number;
  curYaw: number;
  targetYaw: number;
  curSpeed: number;
  bikeActive: boolean;
  town: OpenWorldTownId;
  visible: boolean;
  // Human-like virtual player AI fields
  personality?: CompanionPersonality;
  seed: number;
  speedJitter: number;
  gait: CompanionGait;
  activity: CompanionActivity;
  activityTimer: number;
  // Curved Bezier leg navigation
  navNodeIdx: number;
  prevNodeIdx: number;
  legStartX: number;
  legStartZ: number;
  legCtrlX: number;
  legCtrlZ: number;
  legGoalX: number;
  legGoalZ: number;
  legProgress: number;
  legLen: number;
  stuckTimer: number;
  // Playful hops & camera glances
  hopTime: number;
  hopCooldown: number;
  lookBaseYaw: number;
  // Emotes, reactive mirroring, Boutique shopping & bot-to-bot hangouts
  emoteCooldown: number;
  emoteCycleIdx: number;
  pendingReactionTimer: number;
  pendingReactionEmote: string | null;
  danceTargetX: number;
  danceTargetZ: number;
  hangoutPartnerIdx: number;
  hangoutIsWinner: boolean;
  hangoutTrophyFired: boolean;
  boutiqueSwapped: boolean;
  farFrameCounter: number;
}

const WHISKER_ANGLES = [0, 0.55, -0.55, 1.05, -1.05, 1.65, -1.65] as const;

export class SocialMultiplayerWorld {
  public readonly rootGroup: THREE.Group;

  private readonly toonKit: ToonKit;
  private readonly getGroundY: (x: number, z: number) => number;
  private readonly isPointBlocked: (x: number, z: number, radius?: number) => boolean;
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
  private activePlayerTown: TownId = 'town0';
  private paused = false;
  private disposed = false;

  private lastOnlineStateSig = '';
  private lastDanceSig = '';
  private lastNearbySocialId = '';
  private danceCheckCooldown = 0;
  private hangoutScheduler = 19.0;
  private rosterRotateTimer = 62.0;
  private rosterCursor = 10;
  private debugExposeCooldown = 0;

  constructor(
    toonKit: ToonKit,
    getGroundY: (x: number, z: number) => number,
    callbacks: SocialWorldCallbacks = {},
    roomCodeOrOptions?: string | SocialWorldOptions,
  ) {
    this.toonKit = toonKit;
    this.getGroundY = getGroundY;
    this.callbacks = callbacks;
    if (typeof roomCodeOrOptions === 'string') {
      this.roomCode = normalizeRoomCode(roomCodeOrOptions);
      this.isPointBlocked = () => false;
    } else {
      this.roomCode = normalizeRoomCode(roomCodeOrOptions?.roomCode ?? DEFAULT_ROOM_CODE);
      this.isPointBlocked = roomCodeOrOptions?.isPointBlocked ?? (() => false);
    }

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
      onRemoteChat: (msg) => {
        const actor = this.remoteActors.get(msg.id);
        if (actor) {
          actor.chatBubble?.showMessage(msg.text);
          actor.lastChatText = msg.text;
          actor.lastChatUntilMs = Date.now() + 7050;
        }
        this.callbacks.onRemoteChat?.(msg);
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

  private getGraphForTown(town: OpenWorldTownId): readonly NavNode[] {
    if (town === 'town1') return TOWN1_NAV_GRAPH;
    return PRO_TOWN_GRAPHS[town];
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
    startYaw?: number;
    personality?: CompanionPersonality;
    seed?: number;
  }): SocialAvatarActor {
    const avatar = createStudentAvatar(this.toonKit);
    const cosmetics = createAvatarCosmeticController(avatar.root, this.toonKit, {
      bubbleOffsetY: 2.34,
      initialOutfitId: opts.outfitId,
    });

    const bike = createCompactBike(this.toonKit);
    avatar.root.add(bike.group);

    // Enlarged tap cylinder (radius 0.85, height 2.15) so mobile taps hit effortlessly!
    const hitGeo = new THREE.CylinderGeometry(0.85, 0.85, 2.15, 10);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.position.set(0, 1.075, 0);
    hitMesh.userData.socialPlayerId = opts.id;
    avatar.root.add(hitMesh);

    const np = createNameplateSprite(opts.name, opts.level, opts.isPro, !opts.isCompanion);
    avatar.root.add(np.sprite);

    const chatBubble = !opts.isCompanion
      ? createPlayerChatBubbleHelper(avatar.root, true)
      : undefined;

    let liveRingGeo: THREE.BufferGeometry | undefined;
    let liveRingMat: THREE.Material | undefined;
    // Subtle glowing emerald foot ring under REAL multiplayer friends so they stand out immediately!
    if (!opts.isCompanion) {
      liveRingGeo = new THREE.RingGeometry(0.48, 0.62, 24);
      liveRingMat = new THREE.MeshBasicMaterial({
        color: '#28C295',
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      });
      const liveRing = new THREE.Mesh(liveRingGeo, liveRingMat);
      liveRing.rotation.x = -Math.PI / 2;
      liveRing.position.y = 0.075;
      liveRing.raycast = () => {};
      avatar.root.add(liveRing);
    }

    const seed = opts.seed ?? Math.random() * 100;
    const initYaw =
      opts.startYaw !== undefined ? wrapAngle(opts.startYaw) : wrapAngle((seed % 6.28) - 3.14);

    const sy = this.getGroundY(opts.startX, opts.startZ);
    avatar.root.position.set(opts.startX, sy, opts.startZ);
    avatar.root.rotation.y = initYaw;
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
      nameplateCanvas: np.canvas,
      nameplateSprite: np.sprite,
      nameplateTex: np.tex,
      nameplateMat: np.mat,
      chatBubble,
      liveRingGeo,
      liveRingMat,
      curPos: new THREE.Vector3(opts.startX, sy, opts.startZ),
      targetPos: new THREE.Vector3(opts.startX, sy, opts.startZ),
      prevTargetX: opts.startX,
      prevTargetZ: opts.startZ,
      lastRawPeerYaw: initYaw,
      velX: 0,
      velZ: 0,
      curYaw: initYaw,
      targetYaw: opts.startYaw !== undefined ? initYaw : 0,
      curSpeed: 0,
      bikeActive: false,
      town: 'town1',
      visible: true,
      personality: opts.personality,
      seed,
      speedJitter: 0.94 + ((seed * 13.7) % 1) * 0.12,
      gait: 'sprint',
      activity: 'roam',
      activityTimer: 0,
      navNodeIdx: opts.personality?.startNode ?? 0,
      prevNodeIdx: -1,
      legStartX: opts.startX,
      legStartZ: opts.startZ,
      legCtrlX: opts.startX,
      legCtrlZ: opts.startZ,
      legGoalX: opts.startX,
      legGoalZ: opts.startZ,
      legProgress: 1,
      legLen: 1,
      stuckTimer: 0,
      hopTime: -1,
      hopCooldown: 2.5 + (seed % 5),
      lookBaseYaw: 0,
      emoteCooldown: 7 + (seed % 11),
      emoteCycleIdx: 0,
      pendingReactionTimer: 0,
      pendingReactionEmote: null,
      danceTargetX: opts.startX,
      danceTargetZ: opts.startZ,
      hangoutPartnerIdx: -1,
      hangoutIsWinner: false,
      hangoutTrophyFired: false,
      boutiqueSwapped: false,
      farFrameCounter: 0,
    };
  }

  private disposeActor(actor: SocialAvatarActor): void {
    this.rootGroup.remove(actor.avatar.root);
    actor.chatBubble?.dispose();
    actor.cosmetics.dispose();
    actor.avatar.dispose();
    actor.bikeGeo.dispose();
    actor.hitGeo.dispose();
    actor.hitMat.dispose();
    actor.nameplateTex.dispose();
    actor.nameplateMat.dispose();
    actor.liveRingGeo?.dispose();
    actor.liveRingMat?.dispose();
  }

  private pickNextCurvedLeg(c: SocialAvatarActor, forceNodeIdx?: number): void {
    const graph = this.getGraphForTown(c.town);
    const curIdx = Math.max(0, Math.min(graph.length - 1, c.navNodeIdx));
    const curNode = graph[curIdx];
    const p = c.personality;

    let nextIdx = forceNodeIdx ?? curIdx;
    if (forceNodeIdx === undefined) {
      const candidates = curNode.neighbors;
      // Avoid immediate back-tracking 82% of the time so paths flow naturally around town!
      const nonPrev = candidates.filter((idx) => idx !== c.prevNodeIdx);
      const pool = nonPrev.length > 0 && Math.random() < 0.84 ? nonPrev : candidates;

      // Occasional intentional jog to Boutique (node 1) for live shopping!
      if (
        c.town === 'town1' &&
        p &&
        pool.includes(1) &&
        Math.random() < p.shopperChance * 0.45
      ) {
        nextIdx = 1;
      } else {
        nextIdx = pool[Math.floor(Math.random() * pool.length)] ?? 0;
      }
    }

    const nextNode = graph[nextIdx];
    const isNarrowBridge = curNode.tag === 'bridge' || nextNode.tag === 'bridge';

    // Add subtle human destination jitter around plazas (keep bridges tight on centerline!)
    const jitterRadius = isNarrowBridge ? 0.65 : nextNode.tag === 'boutique' ? 1.1 : 2.35;
    const jAng = Math.random() * Math.PI * 2;
    const jRad = Math.random() * jitterRadius;
    let gx = nextNode.x + Math.cos(jAng) * jRad;
    let gz = nextNode.z + Math.sin(jAng) * jRad;
    if (this.isPointBlocked(gx, gz, 0.45)) {
      gx = nextNode.x;
      gz = nextNode.z;
    }

    const sx = c.curPos.x;
    const sz = c.curPos.z;
    const dx = gx - sx;
    const dz = gz - sz;
    const dist = Math.max(0.8, Math.hypot(dx, dz));

    // Quadratic Bezier curved arc off centerline (human players NEVER run laser-straight!)
    const perpX = -dz / dist;
    const perpZ = dx / dist;
    const maxCurve = isNarrowBridge ? 0.55 : Math.min(4.2, dist * 0.28);
    const sign = Math.random() < 0.5 ? -1 : 1;
    const curveMag = (0.35 + Math.random() * 0.65) * maxCurve * sign;
    let ctrlX = (sx + gx) * 0.5 + perpX * curveMag;
    let ctrlZ = (sz + gz) * 0.5 + perpZ * curveMag;
    if (this.isPointBlocked(ctrlX, ctrlZ, 0.55)) {
      // Try opposite arc side, else softer curve
      const altX = (sx + gx) * 0.5 - perpX * curveMag * 0.7;
      const altZ = (sz + gz) * 0.5 - perpZ * curveMag * 0.7;
      if (!this.isPointBlocked(altX, altZ, 0.55)) {
        ctrlX = altX;
        ctrlZ = altZ;
      } else {
        ctrlX = (sx + gx) * 0.5;
        ctrlZ = (sz + gz) * 0.5;
      }
    }

    c.prevNodeIdx = curIdx;
    c.navNodeIdx = nextIdx;
    c.legStartX = sx;
    c.legStartZ = sz;
    c.legCtrlX = ctrlX;
    c.legCtrlZ = ctrlZ;
    c.legGoalX = gx;
    c.legGoalZ = gz;
    c.legProgress = 0;
    c.legLen = dist * 1.06;
    c.stuckTimer = 0;

    // Pick natural real-player gait: Bike on long avenues, Sprint/Walk on shorter hops!
    const wantBike =
      !isNarrowBridge &&
      nextNode.tag !== 'boutique' &&
      nextNode.tag !== 'leaderboard' &&
      dist > 18 &&
      Math.random() < (p?.bikeAffinity ?? 0.4);

    if (wantBike) {
      c.gait = 'bike';
      c.bikeActive = true;
      c.bikeGroup.visible = true;
      c.cosmetics.stopEmote();
    } else {
      c.bikeActive = false;
      c.bikeGroup.visible = false;
      c.gait = Math.random() < (p?.sprintAffinity ?? 0.72) ? 'sprint' : 'walk';
    }
  }

  private initAmbientCompanions(): void {
    for (let i = 0; i < INITIAL_COMPANION_ROSTER.length; i += 1) {
      const bp = INITIAL_COMPANION_ROSTER[i];
      const node = TOWN1_NAV_GRAPH[bp.startNode] ?? TOWN1_NAV_GRAPH[0];
      const angle = i * 1.15;
      const sx = node.x + Math.cos(angle) * 1.3;
      const sz = node.z + Math.sin(angle) * 1.3;
      const actor = this.createActor({
        id: bp.id,
        name: bp.name,
        level: bp.level,
        isPro: bp.isPro,
        outfitId: bp.outfitId,
        isCompanion: true,
        startX: sx,
        startZ: sz,
        personality: bp,
        seed: (i + 1) * 7.31,
      });
      actor.town = 'town1';
      this.pickNextCurvedLeg(actor);
      this.companions.push(actor);
    }
    this.updateCompanionVisibility();
  }

  private relocateCompanionsForTown(playerTown: OpenWorldTownId): void {
    // Keep companions distributed cleanly: in Town 1 all 8 roam Town 1;
    // when visiting Pro Towns 2-5, relocate 4 companions into that Pro Town so it feels bustling!
    const targetProCount = playerTown === 'town1' ? 0 : 4;
    for (let i = 0; i < this.companions.length; i += 1) {
      const c = this.companions[i];
      const desiredTown: OpenWorldTownId = i < targetProCount ? playerTown : 'town1';
      if (c.town === desiredTown) continue;
      c.town = desiredTown;
      const graph = this.getGraphForTown(desiredTown);
      const spawnIdx = i % graph.length;
      const node = graph[spawnIdx];
      c.curPos.set(node.x + (i - 2) * 1.4, this.getGroundY(node.x, node.z), node.z + (i % 2) * 1.4);
      c.velX = 0;
      c.velZ = 0;
      c.navNodeIdx = spawnIdx;
      c.prevNodeIdx = -1;
      c.activity = 'roam';
      c.hangoutPartnerIdx = -1;
      c.cosmetics.stopEmote();
      this.pickNextCurvedLeg(c);
    }
  }

  private rotateDistantCompanionIdentity(playerX: number, playerZ: number): void {
    // Pick a visible companion > 36m away from the player and rotate to a fresh leaderboard player!
    const candidates = this.companions.filter(
      (c) =>
        c.visible &&
        c.activity === 'roam' &&
        Math.hypot(playerX - c.curPos.x, playerZ - c.curPos.z) > 36,
    );
    if (candidates.length === 0) return;

    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    const poolLen = SEEDED_LEADERBOARD_PLAYERS.length;
    if (poolLen === 0) return;

    const entry = SEEDED_LEADERBOARD_PLAYERS[this.rosterCursor % poolLen];
    this.rosterCursor = (this.rosterCursor + 3) % poolLen;

    chosen.name = entry.name;
    chosen.level = entry.level;
    chosen.isPro = entry.isPro;
    chosen.cosmetics.applyOutfit(entry.outfitId);
    drawNameplateCanvas(chosen.nameplateCanvas, chosen.name, chosen.level, chosen.isPro);
    chosen.nameplateTex.needsUpdate = true;
  }

  private syncRemotePeers(peers: RemotePlayerState[]): void {
    const aliveIds = new Set<string>();
    for (const peer of peers) {
      aliveIds.add(peer.id);
      const wrappedYaw = wrapAngle(peer.yaw);
      let actor = this.remoteActors.get(peer.id);
      let isFreshSpawn = false;
      if (!actor) {
        isFreshSpawn = true;
        actor = this.createActor({
          id: peer.id,
          name: peer.name,
          level: peer.level,
          isPro: peer.isPro,
          outfitId: peer.outfitId,
          isCompanion: false,
          startX: peer.x,
          startZ: peer.z,
          startYaw: wrappedYaw,
        });
        this.remoteActors.set(peer.id, actor);
      } else if (actor.name !== peer.name || actor.level !== peer.level || actor.isPro !== peer.isPro) {
        actor.name = peer.name;
        actor.level = peer.level;
        actor.isPro = peer.isPro;
        drawNameplateCanvas(actor.nameplateCanvas, peer.name, peer.level, peer.isPro, true);
        actor.nameplateTex.needsUpdate = true;
      }

      const gy = this.getGroundY(peer.x, peer.z);
      const targetY = Math.abs(peer.y) < 0.02 ? gy : peer.y;

      if (isFreshSpawn) {
        actor.curPos.set(peer.x, targetY, peer.z);
        actor.targetPos.set(peer.x, targetY, peer.z);
        actor.prevTargetX = peer.x;
        actor.prevTargetZ = peer.z;
        actor.lastRawPeerYaw = wrappedYaw;
        actor.curYaw = wrappedYaw;
        actor.targetYaw = wrappedYaw;
        actor.avatar.root.position.set(peer.x, targetY + (peer.bike ? 0.16 : 0), peer.z);
        actor.avatar.root.rotation.y = wrappedYaw;
      } else {
        const dx = peer.x - actor.prevTargetX;
        const dz = peer.z - actor.prevTargetZ;
        const disp = Math.hypot(dx, dz);

        if (disp > 0.08) {
          const moveYaw = Math.atan2(dx, dz);
          if (peer.spd > 0.2 && Math.abs(shortestSignedAngle(wrappedYaw, moveYaw)) > 0.85) {
            actor.targetYaw = wrapAngle(moveYaw);
          } else {
            actor.targetYaw = wrappedYaw;
          }
          actor.prevTargetX = peer.x;
          actor.prevTargetZ = peer.z;
          actor.lastRawPeerYaw = wrappedYaw;
        } else if (
          peer.spd <= 0.2 ||
          Math.abs(shortestSignedAngle(actor.lastRawPeerYaw, wrappedYaw)) > 0.02
        ) {
          actor.targetYaw = wrappedYaw;
          actor.lastRawPeerYaw = wrappedYaw;
        }
        actor.targetPos.set(peer.x, targetY, peer.z);
      }

      actor.curSpeed = peer.spd;
      actor.bikeActive = peer.bike;
      actor.bikeGroup.visible = peer.bike;
      actor.town = (peer.town === 'town0' ? 'town1' : peer.town) as OpenWorldTownId;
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

  private buildRealPeersSummary(): RemotePeerSummary[] {
    if (!this.isOnlineTown) return [];
    const list: RemotePeerSummary[] = [];
    for (const actor of this.remoteActors.values()) {
      list.push({
        id: actor.id,
        name: actor.name,
        level: actor.level,
        isPro: actor.isPro,
        x: Math.round(actor.targetPos.x * 10) / 10,
        z: Math.round(actor.targetPos.z * 10) / 10,
        town: actor.town,
      });
    }
    return list;
  }

  private emitOnlineState(): void {
    const realPeers = this.buildRealPeersSummary();
    const realPeerCount = realPeers.length;
    const ambientCount = this.isOnlineTown ? Math.max(0, 8 - realPeerCount) : 0;
    const state: OnlineMultiplayerState = {
      status: this.isOnlineTown ? this.client.getStatus() : 'offline',
      roomCode: this.roomCode,
      realPeerCount,
      ambientCount,
      totalVisibleCount: this.isOnlineTown ? 1 + realPeerCount + ambientCount : 0,
      inOnlineWorld: this.isOnlineTown,
      realPeers,
    };
    const peerSig = realPeers
      .map((p) => `${p.id}:${p.name}:${Math.round(p.x / 2)},${Math.round(p.z / 2)}`)
      .join(';');
    const sig = `${state.status}|${state.roomCode}|${state.realPeerCount}|${state.ambientCount}|${state.inOnlineWorld ? 1 : 0}|${peerSig}`;
    if (sig !== this.lastOnlineStateSig) {
      this.lastOnlineStateSig = sig;
      this.callbacks.onOnlineStateChange?.(state);
    }
  }

  public forceReconnect(): void {
    if (this.isOnlineTown && !this.disposed) {
      this.client.forceReconnect();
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
    const prevTown = this.activePlayerTown;
    this.activePlayerTown = town;
    const shouldBeOnline = town !== 'town0';

    if (shouldBeOnline && town !== prevTown) {
      this.relocateCompanionsForTown(town as OpenWorldTownId);
    }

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
      if (this.lastNearbySocialId !== '') {
        this.lastNearbySocialId = '';
        this.callbacks.onNearbySocialTargetChange?.(null);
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

  public sendEmote(emoteId: string, playerX?: number, playerZ?: number): void {
    if (this.isOnlineTown) {
      this.client.sendEmote(emoteId);
      if (typeof playerX === 'number' && typeof playerZ === 'number') {
        this.onLocalPlayerEmote(emoteId, playerX, playerZ);
      }
    }
  }

  public sendChat(text: string): void {
    if (this.isOnlineTown && !this.disposed) {
      this.client.sendChat(text);
    }
  }

  /** Reactive human-like response when the real player emotes or drops a Neon Boombox! */
  public onLocalPlayerEmote(emoteId: string, playerX: number, playerZ: number): void {
    if (!this.isOnlineTown || this.paused) return;
    const isBoombox = emoteId === 'neon_boombox_dance';
    let reacted = 0;
    const maxReactors = isBoombox ? 3 : 2;

    for (let i = 0; i < this.companions.length && reacted < maxReactors; i += 1) {
      const c = this.companions[i];
      if (!c.visible || c.activity === 'bot_hangout') continue;
      const dist = Math.hypot(playerX - c.curPos.x, playerZ - c.curPos.z);
      if (dist > (isBoombox ? 20 : 15)) continue;

      if (isBoombox) {
        // Sprint over into a 2.6–3.8m dance ring around the player & sync-dance!
        const ang = (reacted / 3) * Math.PI * 2 + 0.5 + Math.random() * 0.6;
        const rad = 2.6 + reacted * 0.45;
        let tx = playerX + Math.cos(ang) * rad;
        let tz = playerZ + Math.sin(ang) * rad;
        if (this.isPointBlocked(tx, tz, 0.45)) {
          tx = c.curPos.x;
          tz = c.curPos.z;
        }
        c.bikeActive = false;
        c.bikeGroup.visible = false;
        c.gait = 'sprint';
        c.activity = 'join_player_dance';
        c.activityTimer = 7.5;
        c.danceTargetX = tx;
        c.danceTargetZ = tz;
        c.pendingReactionEmote = 'neon_boombox_dance';
        c.pendingReactionTimer = 0.35 + reacted * 0.25;
        reacted += 1;
      } else {
        // Queue natural 0.55–1.35s human reaction (mirror wave/bow/cheer or signature emote!)
        const reply =
          emoteId === 'wave' || emoteId === 'bow' || emoteId === 'cheer' || emoteId === 'thumbs_up'
            ? emoteId
            : Math.random() < 0.55
              ? 'cheer'
              : 'wave';
        c.pendingReactionEmote = reply;
        c.pendingReactionTimer = 0.55 + Math.random() * 0.8;
        reacted += 1;
      }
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
    const realPeers = this.buildRealPeersSummary();
    const realPeerCount = realPeers.length;
    const ambientCount = this.isOnlineTown ? Math.max(0, 8 - realPeerCount) : 0;
    return {
      status: this.isOnlineTown ? this.client.getStatus() : 'offline',
      roomCode: this.roomCode,
      realPeerCount,
      ambientCount,
      totalVisibleCount: this.isOnlineTown ? 1 + realPeerCount + ambientCount : 0,
      inOnlineWorld: this.isOnlineTown,
      realPeers,
    };
  }

  // ==========================================================================
  // Human-Like Steering Step (Curved Bezier + Joystick Sway + Whisker Avoidance)
  // ==========================================================================
  private steerCompanionTowards(
    c: SocialAvatarActor,
    goalX: number,
    goalZ: number,
    targetSpeed: number,
    dt: number,
    t: number,
    playerX: number,
    playerZ: number,
    useJoystickSway: boolean,
  ): number {
    const dx = goalX - c.curPos.x;
    const dz = goalZ - c.curPos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.05) {
      c.velX *= 0.7;
      c.velZ *= 0.7;
      return Math.hypot(c.velX, c.velZ);
    }

    let dirX = dx / dist;
    let dirZ = dz / dist;

    // Organic thumb-joystick micro-sway so movement NEVER feels robotic!
    if (useJoystickSway && dist > 2.2) {
      const sway =
        Math.sin(t * 1.15 + c.seed) * 0.2 + Math.cos(t * 2.4 + c.seed * 1.7) * 0.11;
      const perpX = -dirZ;
      const perpZ = dirX;
      dirX += perpX * sway;
      dirZ += perpZ * sway;
      const nLen = Math.hypot(dirX, dirZ) || 1;
      dirX /= nLen;
      dirZ /= nLen;
    }

    // Soft personal-space steering around the real player (never clip through them, never freeze!)
    const pdx = c.curPos.x - playerX;
    const pdz = c.curPos.z - playerZ;
    const pDist = Math.hypot(pdx, pdz);
    if (pDist > 0.05 && pDist < 1.9) {
      const push = (1.9 - pDist) / 1.9;
      dirX += (pdx / pDist) * push * 0.9;
      dirZ += (pdz / pDist) * push * 0.9;
      const nLen = Math.hypot(dirX, dirZ) || 1;
      dirX /= nLen;
      dirZ /= nLen;
    }

    // Corner braking: slow slightly on sharp heading changes like a real joystick user!
    const desiredYaw = Math.atan2(dirX, dirZ);
    const yawErr = Math.abs(Math.atan2(Math.sin(desiredYaw - c.curYaw), Math.cos(desiredYaw - c.curYaw)));
    const cornerScale = yawErr > 0.7 ? 0.68 : yawErr > 0.35 ? 0.86 : 1.0;
    const arriveScale = dist < 2.0 ? Math.max(0.45, dist / 2.0) : 1.0;
    const spd = targetSpeed * cornerScale * arriveScale;

    // Whisker obstacle & canal avoidance probe (checks ahead before stepping!)
    const probeDist = c.bikeActive ? 1.55 : 1.05;
    let chosenDirX = dirX;
    let chosenDirZ = dirZ;
    let foundClear = false;
    const baseAng = Math.atan2(dirX, dirZ);
    for (let w = 0; w < WHISKER_ANGLES.length; w += 1) {
      const ang = baseAng + WHISKER_ANGLES[w];
      const wx = Math.sin(ang);
      const wz = Math.cos(ang);
      if (!this.isPointBlocked(c.curPos.x + wx * probeDist, c.curPos.z + wz * probeDist, 0.44)) {
        chosenDirX = wx;
        chosenDirZ = wz;
        foundClear = true;
        break;
      }
    }

    const accel = c.bikeActive ? 5.8 : 9.2;
    const k = 1 - Math.exp(-dt * accel);
    const desVx = foundClear ? chosenDirX * spd : 0;
    const desVz = foundClear ? chosenDirZ * spd : 0;
    c.velX += (desVx - c.velX) * k;
    c.velZ += (desVz - c.velZ) * k;

    const candX = c.curPos.x + c.velX * dt;
    const candZ = c.curPos.z + c.velZ * dt;

    let moved = false;
    if (!this.isPointBlocked(candX, c.curPos.z, 0.4)) {
      c.curPos.x = candX;
      moved = true;
    } else {
      c.velX *= 0.15;
    }
    if (!this.isPointBlocked(c.curPos.x, candZ, 0.4)) {
      c.curPos.z = candZ;
      moved = true;
    } else {
      c.velZ *= 0.15;
    }

    c.curPos.y = this.getGroundY(c.curPos.x, c.curPos.z);
    const actualSpd = Math.hypot(c.velX, c.velZ);
    if (actualSpd > 0.25) {
      c.targetYaw = Math.atan2(c.velX, c.velZ);
    }

    if (!moved || actualSpd < 0.35) {
      c.stuckTimer += dt;
    } else {
      c.stuckTimer = 0;
    }
    return actualSpd;
  }

  private tryScheduleBotHangout(): void {
    // Pair 2 roaming Town 1 companions that are near each other for a brief plaza hangout / mock 1v1 duel!
    for (let i = 0; i < this.companions.length; i += 1) {
      const a = this.companions[i];
      if (!a.visible || a.activity !== 'roam' || a.town !== 'town1' || a.bikeActive) continue;
      for (let j = i + 1; j < this.companions.length; j += 1) {
        const b = this.companions[j];
        if (!b.visible || b.activity !== 'roam' || b.town !== 'town1' || b.bikeActive) continue;
        const d = Math.hypot(a.curPos.x - b.curPos.x, a.curPos.z - b.curPos.z);
        if (d > 2.0 && d < 12.0) {
          // Avoid starting a hangout right on a narrow bridge!
          if (a.curPos.z > 53 && a.curPos.z < 71) continue;
          const dur = 5.5 + Math.random() * 2.5;
          a.activity = 'bot_hangout';
          b.activity = 'bot_hangout';
          a.activityTimer = dur;
          b.activityTimer = dur;
          a.hangoutPartnerIdx = j;
          b.hangoutPartnerIdx = i;
          a.hangoutIsWinner = Math.random() < 0.5;
          b.hangoutIsWinner = !a.hangoutIsWinner;
          a.hangoutTrophyFired = false;
          b.hangoutTrophyFired = false;
          a.cosmetics.triggerEmote('wave');
          b.cosmetics.triggerEmote('cheer');
          return;
        }
      }
    }
  }

  // ==========================================================================
  // Per-Frame Update (Remote Interpolation, Human-Like Virtual Players & Dance)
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
      const ox = actor.curPos.x;
      const oz = actor.curPos.z;
      const nx = THREE.MathUtils.damp(ox, actor.targetPos.x, 9.5, dt);
      const ny = THREE.MathUtils.damp(actor.curPos.y, actor.targetPos.y, 9.5, dt);
      const nz = THREE.MathUtils.damp(oz, actor.targetPos.z, 9.5, dt);
      actor.curPos.set(nx, ny, nz);

      let desiredYaw = actor.targetYaw;
      const stepDx = nx - ox;
      const stepDz = nz - oz;
      const stepDisp = Math.hypot(stepDx, stepDz);
      if (stepDisp > 0.012 && actor.curSpeed > 0.25) {
        const stepYaw = Math.atan2(stepDx, stepDz);
        const yawMismatch = Math.abs(shortestSignedAngle(desiredYaw, stepYaw));
        if (yawMismatch > 0.85) {
          desiredYaw = stepYaw;
        } else if (yawMismatch > 0.18) {
          desiredYaw = wrapAngle(desiredYaw + shortestSignedAngle(desiredYaw, stepYaw) * 0.35);
        }
      }

      const diff = shortestSignedAngle(actor.curYaw, desiredYaw);
      const turnRate = actor.curSpeed <= 0.1 ? 12.0 : 11.0;
      actor.curYaw = wrapAngle(actor.curYaw + diff * (1 - Math.exp(-dt * turnRate)));

      const visualSpeed =
        actor.curSpeed > 0.1
          ? actor.curSpeed
          : dt > 0.001
            ? Math.min(HUMAN_BIKE_SPEED, stepDisp / dt)
            : 0;

      actor.avatar.root.position.set(
        actor.curPos.x,
        actor.curPos.y + (actor.bikeActive ? 0.16 : 0),
        actor.curPos.z,
      );
      actor.avatar.root.rotation.y = actor.curYaw;
      actor.avatar.update(dt, actor.bikeActive ? visualSpeed * 0.45 : visualSpeed, t);
      actor.cosmetics.update(dt, t, visualSpeed);
      actor.chatBubble?.update(dt);
    }

    // 3. Schedule occasional bot-to-bot plaza hangouts/mock duels & off-screen roster rotation
    this.hangoutScheduler -= dt;
    if (this.hangoutScheduler <= 0) {
      this.hangoutScheduler = 24 + Math.random() * 14;
      this.tryScheduleBotHangout();
    }
    this.rosterRotateTimer -= dt;
    if (this.rosterRotateTimer <= 0) {
      this.rosterRotateTimer = 55 + Math.random() * 30;
      this.rotateDistantCompanionIdentity(playerX, playerZ);
    }

    // 4. Animate Human-Like Virtual Players (curved steering, real speeds, bikes, hops, shopping & social!)
    for (let i = 0; i < this.companions.length; i += 1) {
      const c = this.companions[i];
      if (!c.visible || !c.personality) continue;

      const p = c.personality;
      const distToPlayer = Math.hypot(playerX - c.curPos.x, playerZ - c.curPos.z);

      // Process delayed human reaction to player emotes!
      if (c.pendingReactionEmote && c.pendingReactionTimer > 0) {
        c.pendingReactionTimer -= dt;
        if (c.pendingReactionTimer <= 0) {
          const em = c.pendingReactionEmote;
          c.pendingReactionEmote = null;
          if (c.activity !== 'join_player_dance') {
            c.bikeActive = false;
            c.bikeGroup.visible = false;
            c.activity = 'emote_react';
            c.activityTimer = 2.6;
            c.targetYaw = Math.atan2(playerX - c.curPos.x, playerZ - c.curPos.z);
            c.cosmetics.triggerEmote(em);
          }
        }
      }

      let moveSpeed = 0;
      let hopY = 0;

      if (c.activity === 'join_player_dance') {
        c.activityTimer -= dt;
        const dDance = Math.hypot(c.danceTargetX - c.curPos.x, c.danceTargetZ - c.curPos.z);
        if (dDance > 0.75 && !c.cosmetics.getActiveEmoteId()) {
          moveSpeed = this.steerCompanionTowards(
            c,
            c.danceTargetX,
            c.danceTargetZ,
            HUMAN_SPRINT_SPEED * c.speedJitter,
            dt,
            t,
            playerX,
            playerZ,
            true,
          );
        } else {
          c.velX *= 0.75;
          c.velZ *= 0.75;
          c.targetYaw = Math.atan2(playerX - c.curPos.x, playerZ - c.curPos.z);
          if (!c.cosmetics.getActiveEmoteId() && c.activityTimer > 1.5) {
            c.cosmetics.triggerEmote('neon_boombox_dance');
          }
        }
        if (c.activityTimer <= 0) {
          c.activity = 'roam';
          c.cosmetics.stopEmote();
          this.pickNextCurvedLeg(c);
        }
      } else if (c.activity === 'bot_hangout') {
        c.activityTimer -= dt;
        const partner = this.companions[c.hangoutPartnerIdx];
        if (!partner || !partner.visible || c.activityTimer <= 0) {
          c.activity = 'roam';
          c.hangoutPartnerIdx = -1;
          this.pickNextCurvedLeg(c);
        } else {
          const pdx = partner.curPos.x - c.curPos.x;
          const pdz = partner.curPos.z - c.curPos.z;
          const pDist = Math.hypot(pdx, pdz);
          if (pDist > 2.6) {
            moveSpeed = this.steerCompanionTowards(
              c,
              partner.curPos.x,
              partner.curPos.z,
              HUMAN_WALK_SPEED,
              dt,
              t,
              playerX,
              playerZ,
              false,
            );
          } else {
            c.velX *= 0.75;
            c.velZ *= 0.75;
            c.targetYaw = Math.atan2(pdx, pdz);
            // Halfway through hangout, mock 1v1 winner pops the 3D Victory Trophy!
            if (c.hangoutIsWinner && !c.hangoutTrophyFired && c.activityTimer < 2.6) {
              c.hangoutTrophyFired = true;
              c.cosmetics.triggerVictoryTrophy();
            }
          }
        }
      } else if (c.activity === 'boutique_shop') {
        c.activityTimer -= dt;
        c.velX *= 0.75;
        c.velZ *= 0.75;
        // Face east toward the Style Boutique showcase windows!
        c.targetYaw = Math.atan2(TOWN1_BOUTIQUE_POS[0] + 4 - c.curPos.x, TOWN1_BOUTIQUE_POS[2] - c.curPos.z);
        if (!c.boutiqueSwapped && c.activityTimer < 1.55) {
          c.boutiqueSwapped = true;
          const outfitPool = c.isPro ? ALL_OUTFIT_IDS : FREE_AND_COIN_OUTFITS;
          const curOutfit = c.cosmetics.getOutfitId();
          const nextOutfit =
            outfitPool[(outfitPool.indexOf(curOutfit) + 1 + Math.floor(Math.random() * 3)) % outfitPool.length] ??
            curOutfit;
          c.cosmetics.applyOutfit(nextOutfit);
          c.cosmetics.triggerEmote(Math.random() < 0.5 ? 'cheer' : 'thumbs_up');
        }
        if (c.activityTimer <= 0) {
          c.activity = 'roam';
          c.boutiqueSwapped = false;
          this.pickNextCurvedLeg(c);
        }
      } else if (c.activity === 'emote_react' || c.activity === 'idle_look') {
        c.activityTimer -= dt;
        c.velX *= 0.78;
        c.velZ *= 0.78;
        if (c.activity === 'idle_look') {
          // Natural camera look-around glance left/right while checking map/phone!
          c.targetYaw = c.lookBaseYaw + Math.sin(t * 1.35 + c.seed) * 0.72;
        }
        if (c.activityTimer <= 0 && !c.cosmetics.getActiveEmoteId()) {
          c.activity = 'roam';
          this.pickNextCurvedLeg(c);
        }
      } else {
        // Active curved human-like roaming!
        const activeEmoteId = c.cosmetics.getActiveEmoteId();
        c.emoteCooldown -= dt;
        if (
          !activeEmoteId &&
          !c.bikeActive &&
          c.emoteCooldown <= 0 &&
          distToPlayer < 26 &&
          (c.curPos.z < 53 || c.curPos.z > 71)
        ) {
          const nextEmote = p.emotes[c.emoteCycleIdx % p.emotes.length];
          c.emoteCycleIdx += 1;
          c.emoteCooldown = 16 + Math.random() * 14;
          c.cosmetics.triggerEmote(nextEmote);
          c.activity = 'emote_react';
          c.activityTimer = nextEmote === 'neon_boombox_dance' ? 6.2 : 3.2;
          if (distToPlayer < 12) {
            c.targetYaw = Math.atan2(playerX - c.curPos.x, playerZ - c.curPos.z);
          }
        } else {
          const baseSpd =
            c.gait === 'bike'
              ? HUMAN_BIKE_SPEED
              : c.gait === 'sprint'
                ? HUMAN_SPRINT_SPEED
                : HUMAN_WALK_SPEED;
          const desiredSpd = baseSpd * c.speedJitter;

          // Advance smooth Bezier look-ahead carrot along the curved path!
          const advanceStep = (desiredSpd * dt) / Math.max(2.0, c.legLen);
          c.legProgress = Math.min(1, c.legProgress + advanceStep * 0.92);
          const lookU = Math.min(1, c.legProgress + 0.2);
          const inv = 1 - lookU;
          const bx = inv * inv * c.legStartX + 2 * inv * lookU * c.legCtrlX + lookU * lookU * c.legGoalX;
          const bz = inv * inv * c.legStartZ + 2 * inv * lookU * c.legCtrlZ + lookU * lookU * c.legGoalZ;

          moveSpeed = this.steerCompanionTowards(
            c,
            bx,
            bz,
            desiredSpd,
            dt,
            t,
            playerX,
            playerZ,
            !c.bikeActive,
          );

          // Playful human jump-hop while sprinting on foot!
          if (!c.bikeActive && moveSpeed > 5.2 && c.hopTime < 0) {
            c.hopCooldown -= dt;
            if (c.hopCooldown <= 0) {
              c.hopCooldown = 4.2 + Math.random() * 6.5;
              if (Math.random() < p.hopAffinity) {
                c.hopTime = 0;
              }
            }
          }

          const distToGoal = Math.hypot(c.legGoalX - c.curPos.x, c.legGoalZ - c.curPos.z);
          if (distToGoal < (c.bikeActive ? 2.4 : 1.55) || c.stuckTimer > 0.85) {
            const graph = this.getGraphForTown(c.town);
            const arrivedNode = graph[c.navNodeIdx];
            if (
              c.town === 'town1' &&
              arrivedNode?.tag === 'boutique' &&
              Math.random() < p.shopperChance
            ) {
              c.bikeActive = false;
              c.bikeGroup.visible = false;
              c.activity = 'boutique_shop';
              c.activityTimer = 2.8 + Math.random() * 1.4;
              c.boutiqueSwapped = false;
            } else if (
              !c.bikeActive &&
              arrivedNode?.tag !== 'bridge' &&
              Math.random() < 0.26
            ) {
              // Brief natural "looking around / checking map" pause
              c.activity = 'idle_look';
              c.activityTimer = 1.1 + Math.random() * 1.9;
              c.lookBaseYaw = c.curYaw;
            } else {
              this.pickNextCurvedLeg(c);
            }
          }
        }
      }

      // Parabolic sprint hop arc
      if (c.hopTime >= 0) {
        c.hopTime += dt;
        const hopDur = 0.42;
        if (c.hopTime >= hopDur) {
          c.hopTime = -1;
          hopY = 0;
        } else {
          hopY = Math.sin((c.hopTime / hopDur) * Math.PI) * 0.52;
        }
      }

      // Smooth human yaw turn
      let diff = c.targetYaw - c.curYaw;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      c.curYaw += diff * (1 - Math.exp(-dt * (c.bikeActive ? 7.5 : 11.5)));

      c.curSpeed = moveSpeed;
      c.avatar.root.position.set(
        c.curPos.x,
        c.curPos.y + (c.bikeActive ? 0.16 : 0) + hopY,
        c.curPos.z,
      );
      c.avatar.root.rotation.y = c.curYaw;

      // Thermal-safe distance-aware limb & aura animation throttling!
      if (distToPlayer <= 65) {
        c.avatar.update(dt, c.bikeActive ? moveSpeed * 0.42 : moveSpeed, t + i * 0.7);
        c.cosmetics.update(dt, t + i * 0.7, moveSpeed);
      } else {
        c.farFrameCounter += 1;
        if (c.farFrameCounter >= 3) {
          c.farFrameCounter = 0;
          c.avatar.update(dt * 3, c.bikeActive ? moveSpeed * 0.42 : moveSpeed, t + i * 0.7);
          c.cosmetics.update(dt * 3, t + i * 0.7, moveSpeed);
        }
      }
    }

    // 5. Detect Nearby Joinable Dance (8.0m) & Closest Duelable Social Player (5.2m) (~5Hz)
    this.danceCheckCooldown -= dt;
    if (this.danceCheckCooldown <= 0) {
      this.danceCheckCooldown = 0.2;
      let bestDance: JoinableDancePrompt | null = null;
      let bestDist = 8.0;
      let bestNearby: NearbySocialPrompt | null = null;
      let bestNearbyDist = 5.2001;

      const checkActor = (actor: SocialAvatarActor) => {
        if (!actor.visible || !actor.avatar.root.visible) return;
        const d = Math.hypot(playerX - actor.curPos.x, playerZ - actor.curPos.z);
        if (actor.cosmetics.isHostingJoinableDance() && d < bestDist) {
          bestDist = d;
          bestDance = {
            hostId: actor.id,
            hostName: actor.name,
            emoteId: actor.cosmetics.getActiveEmoteId() ?? 'neon_boombox_dance',
            distanceMeters: Number(d.toFixed(1)),
          };
        }
        if (d < bestNearbyDist) {
          bestNearbyDist = d;
          bestNearby = {
            target: {
              id: actor.id,
              name: actor.name,
              level: actor.level,
              isPro: actor.isPro,
              outfitId: actor.cosmetics.getOutfitId(),
              isCompanion: actor.isCompanion,
              isDancing: actor.cosmetics.isHostingJoinableDance(),
              activeEmoteId: actor.cosmetics.getActiveEmoteId(),
            },
            distanceMeters: Number(d.toFixed(1)),
          };
        }
      };

      for (const actor of this.remoteActors.values()) checkActor(actor);
      for (const comp of this.companions) checkActor(comp);

      const sig = bestDance
        ? `${(bestDance as JoinableDancePrompt).hostId}|${(bestDance as JoinableDancePrompt).emoteId}`
        : '';
      if (sig !== this.lastDanceSig) {
        this.lastDanceSig = sig;
        this.callbacks.onJoinableDanceChange?.(bestDance);
      }

      const nearbyId = bestNearby ? (bestNearby as NearbySocialPrompt).target.id : '';
      if (nearbyId !== this.lastNearbySocialId) {
        this.lastNearbySocialId = nearbyId;
        this.callbacks.onNearbySocialTargetChange?.(bestNearby);
      }
    }

    // Lightweight QA telemetry snapshot (~2Hz, zero impact)
    this.debugExposeCooldown -= dt;
    if (this.debugExposeCooldown <= 0) {
      this.debugExposeCooldown = 0.5;
      const nowMs = Date.now();
      (window as unknown as { __kpSocialDebug?: unknown; __kpRemotePeersDebug?: unknown }).__kpSocialDebug =
        this.companions
          .filter((c) => c.visible)
          .map((c) => ({
            id: c.id,
            name: c.name,
            x: Number(c.curPos.x.toFixed(2)),
            z: Number(c.curPos.z.toFixed(2)),
            spd: Number(c.curSpeed.toFixed(2)),
            gait: c.gait,
            bike: c.bikeActive,
            activity: c.activity,
            outfit: c.cosmetics.getOutfitId(),
            emote: c.cosmetics.getActiveEmoteId(),
          }));
      (window as unknown as { __kpRemotePeersDebug?: unknown }).__kpRemotePeersDebug = Array.from(
        this.remoteActors.values(),
      ).map((r) => ({
        id: r.id,
        name: r.name,
        x: Number(r.curPos.x.toFixed(2)),
        z: Number(r.curPos.z.toFixed(2)),
        curYaw: Number(r.curYaw.toFixed(3)),
        targetYaw: Number(r.targetYaw.toFixed(3)),
        rootRotY: Number(r.avatar.root.rotation.y.toFixed(3)),
        spd: Number(r.curSpeed.toFixed(2)),
        bike: r.bikeActive,
        chatVisible: Boolean(r.lastChatUntilMs && r.lastChatUntilMs > nowMs),
        lastChatText: r.lastChatText ?? '',
      }));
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
