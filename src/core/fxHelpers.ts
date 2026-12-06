import {
  EggCoinParticle,
  FloatingText,
  ShellShard,
  SkyRainItem,
} from '../types/game';
import { AppEffect } from './effects';
import { AppSnapshot, HatchedInfo } from './state';

export function appendFloatingText(
  snap: AppSnapshot,
  effects: AppEffect[],
  text: string,
  x: number,
  y: number,
  color = '#ffe066',
  isBig = false,
  subText?: string,
  variant?: 'damage' | 'crit' | 'enemy-hit'
): AppSnapshot {
  if (snap.game.reducedFx && !isBig) return snap;
  const id = snap.battle.nextFxId;
  const item: FloatingText = { id, text, subText, x, y, color, isBig, variant };
  effects.push({
    type: 'SCHEDULE_COMMAND',
    delayMs: 950,
    command: { type: 'CLEAR_FX', payload: { kind: 'floatingText', id } },
    group: 'fx',
  });
  return {
    ...snap,
    battle: { ...snap.battle, nextFxId: id + 1 },
    fx: {
      ...snap.fx,
      floatingTexts: [...snap.fx.floatingTexts.slice(-18), item],
    },
  };
}

export function appendEggCoins(
  snap: AppSnapshot,
  effects: AppEffect[],
  count: number,
  maxVisual = 4,
  originX?: number,
  originY?: number
): AppSnapshot {
  if (snap.game.reducedFx) return snap;
  const visualCount = Math.min(count, maxVisual);
  let nextId = snap.battle.nextFxId;
  const created: EggCoinParticle[] = [];
  for (let i = 0; i < visualCount; i++) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const startX = side * (10 + Math.random() * 38);
    const startY = -12 + Math.random() * 48;
    created.push({
      id: nextId++,
      startX,
      startY,
      originX,
      originY,
      dx: side * (55 + Math.random() * (maxVisual > 6 ? 180 : 90)),
      peakY: -(35 + Math.random() * (maxVisual > 6 ? 95 : 40)),
      endY: 110 + Math.random() * 75,
      scale: (0.8 + Math.random() * 0.25) * (maxVisual > 6 ? 1.1 : 1),
      duration: 0.8 + Math.random() * 0.35,
    });
  }
  const ids = created.map((c) => c.id);
  effects.push({
    type: 'SCHEDULE_COMMAND',
    delayMs: 1200,
    command: { type: 'CLEAR_FX', payload: { kind: 'eggCoins', ids } },
    group: 'fx',
  });
  return {
    ...snap,
    battle: { ...snap.battle, nextFxId: nextId },
    fx: {
      ...snap.fx,
      eggCoins: [...snap.fx.eggCoins.slice(-32), ...created],
    },
  };
}

export function appendShellShards(
  snap: AppSnapshot,
  effects: AppEffect[],
  originX?: number,
  originY?: number
): AppSnapshot {
  if (snap.game.reducedFx) return snap;
  let nextId = snap.battle.nextFxId;
  const created: ShellShard[] = [];
  const total = 48;
  for (let i = 0; i < total; i++) {
    const angle = Math.random() * Math.PI * 2;
    const startRadius = Math.random() * 52;
    const startX = Math.cos(angle) * startRadius * 0.75;
    const startY = Math.sin(angle) * startRadius;

    const isTiny = i >= 22;
    const isMedium = i >= 8 && i < 22;
    const size = isTiny
      ? 6 + Math.random() * 10
      : isMedium
        ? 14 + Math.random() * 12
        : 24 + Math.random() * 14;

    const spreadX = Math.cos(angle) * (90 + Math.random() * 210);
    const peakY = Math.sin(angle) * (50 + Math.random() * 110) - (isTiny ? 70 : 45);
    const endY = peakY + 180 + Math.random() * 140;

    created.push({
      id: nextId++,
      startX,
      startY,
      originX,
      originY,
      dx: spreadX,
      peakY,
      endY,
      rot: (Math.random() - 0.5) * 900,
      size,
      shapeIdx: i % 4,
      duration: 0.75 + Math.random() * 0.55,
    });
  }
  const ids = created.map((c) => c.id);
  effects.push({
    type: 'SCHEDULE_COMMAND',
    delayMs: 1350,
    command: { type: 'CLEAR_FX', payload: { kind: 'shellShards', ids } },
    group: 'fx',
  });
  return {
    ...snap,
    battle: { ...snap.battle, nextFxId: nextId },
    fx: {
      ...snap.fx,
      shellShards: [...snap.fx.shellShards.slice(-96), ...created],
    },
  };
}

export function appendSkyRain(
  snap: AppSnapshot,
  effects: AppEffect[],
  kind: 'coin' | 'gem',
  count: number,
  color?: string,
  highlightColor?: string
): AppSnapshot {
  if (snap.game.reducedFx) return snap;
  let nextId = snap.battle.nextFxId;
  const created: SkyRainItem[] = [];
  for (let i = 0; i < count; i++) {
    created.push({
      id: nextId++,
      kind,
      color,
      highlightColor,
      x: 4 + Math.random() * 92,
      duration: kind === 'gem' ? 3.2 + Math.random() * 1.4 : 2.1 + Math.random() * 1.3,
      scale: kind === 'gem' ? 1.1 : 0.8 + Math.random() * 0.35,
    });
  }
  const ids = created.map((c) => c.id);
  effects.push({
    type: 'SCHEDULE_COMMAND',
    delayMs: 4900,
    command: { type: 'CLEAR_FX', payload: { kind: 'skyRain', ids } },
    group: 'fx',
  });
  return {
    ...snap,
    battle: { ...snap.battle, nextFxId: nextId },
    fx: {
      ...snap.fx,
      skyRain: [...snap.fx.skyRain.slice(-34), ...created],
    },
  };
}

export function setHatchedFx(
  snap: AppSnapshot,
  effects: AppEffect[],
  info: Omit<HatchedInfo, 'id'>,
  durationMs: number
): AppSnapshot {
  const id = snap.battle.nextFxId;
  effects.push({
    type: 'SCHEDULE_COMMAND',
    delayMs: durationMs,
    command: { type: 'CLEAR_FX', payload: { kind: 'justHatched', id } },
    group: 'fx',
  });
  return {
    ...snap,
    battle: { ...snap.battle, nextFxId: id + 1 },
    fx: {
      ...snap.fx,
      justHatchedInfo: { ...info, id },
    },
  };
}
