import { useSyncExternalStore } from 'react';
import { CardDef, getCardUpgradeReq, rollRandomCard } from '../data/cards';
import { rollEquipmentItem } from '../data/equipment';
import { soundEngine } from '../engine/audio';
import { EquipmentItem, GameState } from '../types/game';
import { AppCommand } from './commands';
import { AppEffect, executeEffects } from './effects';
import { appendSkyRain } from './fxHelpers';
import { AppSnapshot, createInitialGameState, createInitialSnapshot } from './state';
import { transition } from './transitions';

let currentSnapshot: AppSnapshot = createInitialSnapshot();
const listeners = new Set<() => void>();

soundEngine.enabled = currentSnapshot.game.soundEnabled;

function notify(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function getSnapshot(): AppSnapshot {
  return currentSnapshot;
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function dispatch(cmd: AppCommand): void {
  const prevSound = currentSnapshot.game.soundEnabled;
  const result = transition(currentSnapshot, cmd);
  currentSnapshot = result.state;
  if (currentSnapshot.game.soundEnabled !== prevSound) {
    soundEngine.enabled = currentSnapshot.game.soundEnabled;
  }
  notify();
  if (result.effects.length > 0) {
    executeEffects(result.effects, dispatch);
  }
}

export function openTreasureChestSync(): { card: CardDef; gear: EquipmentItem } | null {
  if ((currentSnapshot.game.keyCount || 0) <= 0) return null;
  const card = rollRandomCard();
  const gear = rollEquipmentItem(1 + (currentSnapshot.game.eggsHatched || 0) * 0.02);
  const effects: AppEffect[] = [{ type: 'PLAY_SOUND', sound: 'golden' }];

  const curCards = currentSnapshot.game.collectedCards || {};
  const curEquipped = currentSnapshot.game.equippedMinions || [];
  const nextEquipped =
    curEquipped.length < 5 && !curEquipped.includes(card.id)
      ? [...curEquipped, card.id]
      : curEquipped;

  let nextSnap: AppSnapshot = {
    ...currentSnapshot,
    game: {
      ...currentSnapshot.game,
      keyCount: currentSnapshot.game.keyCount - 1,
      collectedCards: { ...curCards, [card.id]: (curCards[card.id] || 0) + 1 },
      equippedMinions: nextEquipped,
      equipmentInventory: [gear, ...(currentSnapshot.game.equipmentInventory || [])].slice(0, 40),
    },
  };
  nextSnap = appendSkyRain(nextSnap, effects, 'coin', 10);
  currentSnapshot = nextSnap;
  notify();
  executeEffects(effects, dispatch);
  return { card, gear };
}

export function upgradeMinionCardSync(cardId: string): boolean {
  const count = (currentSnapshot.game.collectedCards || {})[cardId] || 0;
  const curLvl = (currentSnapshot.game.cardLevels || {})[cardId] || 1;
  const req = getCardUpgradeReq(curLvl);
  if (count < req.copies || currentSnapshot.game.cookies < req.coins) return false;
  dispatch({ type: 'UPGRADE_MINION', cardId });
  return true;
}

export function exportSaveSync(): string {
  return btoa(unescape(encodeURIComponent(JSON.stringify(currentSnapshot.game))));
}

export function importSaveSync(encoded: string): boolean {
  try {
    const json = decodeURIComponent(escape(atob(encoded.trim())));
    const parsed = JSON.parse(json) as Partial<GameState>;
    if (typeof parsed.cookies !== 'number') return false;
    const base = createInitialGameState();
    const merged: GameState = {
      ...base,
      ...parsed,
      buildings: parsed.buildings ?? {},
      upgrades: Array.isArray(parsed.upgrades) ? parsed.upgrades : [],
      achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
    };
    dispatch({ type: 'IMPORT_SAVE', merged });
    return true;
  } catch {
    return false;
  }
}

export function useSomenSnapshot(): AppSnapshot {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

// Start application-level 100ms tick & 10s autosave outside React component lifecycles
let started = false;
export function ensureStoreStarted(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  window.setInterval(() => {
    dispatch({ type: 'TICK', now: Date.now() });
  }, 100);
  window.setInterval(() => {
    executeEffects([{ type: 'SAVE_GAME', game: currentSnapshot.game }], dispatch);
  }, 10000);
  window.addEventListener('beforeunload', () => {
    executeEffects([{ type: 'SAVE_GAME', game: currentSnapshot.game }], dispatch);
  });
}

ensureStoreStarted();
