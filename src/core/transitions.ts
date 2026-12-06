import { BUILDINGS } from '../data/buildings';
import { getCardUpgradeReq } from '../data/cards';
import { getEquipmentSalvageCoins } from '../data/equipment';
import { UPGRADES } from '../data/upgrades';
import { getBuildingCost, getTotalPotentialPrestigeChips } from '../engine/gameMath';
import { transitionBattle } from './battleTransition';
import { AppCommand, ClearFxKind } from './commands';
import { AppEffect } from './effects';
import { AppSnapshot, createInitialGameState, FxState } from './state';

function clearFxState(fx: FxState, payload: ClearFxKind): FxState {
  switch (payload.kind) {
    case 'floatingText':
      return { ...fx, floatingTexts: fx.floatingTexts.filter((f) => f.id !== payload.id) };
    case 'eggCoins': {
      const idSet = new Set(payload.ids);
      return { ...fx, eggCoins: fx.eggCoins.filter((c) => !idSet.has(c.id)) };
    }
    case 'shellShards': {
      const idSet = new Set(payload.ids);
      return { ...fx, shellShards: fx.shellShards.filter((s) => !idSet.has(s.id)) };
    }
    case 'skyRain': {
      const idSet = new Set(payload.ids);
      return { ...fx, skyRain: fx.skyRain.filter((r) => !idSet.has(r.id)) };
    }
    case 'missShake':
      return { ...fx, missShake: false };
    case 'cookiePulse':
      return { ...fx, cookiePulse: false };
    case 'playerHitFlash':
      return { ...fx, playerHitFlash: false };
    case 'minionAttackFx':
      return { ...fx, minionPulseId: null, minionAttackFx: null };
    case 'justHatched':
      return fx.justHatchedInfo?.id === payload.id ? { ...fx, justHatchedInfo: null } : fx;
    case 'achievementToast':
      return { ...fx, achievementToast: null };
  }
}

export function transition(
  snap: AppSnapshot,
  cmd: AppCommand
): { state: AppSnapshot; effects: AppEffect[] } {
  const battleRes = transitionBattle(snap, cmd);
  if (battleRes) return battleRes;

  const effects: AppEffect[] = [];

  switch (cmd.type) {
    case 'CLEAR_FX':
      return { state: { ...snap, fx: clearFxState(snap.fx, cmd.payload) }, effects };

    case 'TOGGLE_EQUIP_MINION': {
      if (!((snap.game.collectedCards || {})[cmd.cardId] > 0)) {
        return { state: snap, effects };
      }
      const cur = snap.game.equippedMinions || [];
      const nextEquipped = cur.includes(cmd.cardId)
        ? cur.filter((id) => id !== cmd.cardId)
        : cur.length >= 5
          ? [...cur.slice(1), cmd.cardId]
          : [...cur, cmd.cardId];
      return {
        state: { ...snap, game: { ...snap.game, equippedMinions: nextEquipped } },
        effects,
      };
    }

    case 'UPGRADE_MINION': {
      const count = (snap.game.collectedCards || {})[cmd.cardId] || 0;
      const level = (snap.game.cardLevels || {})[cmd.cardId] || 1;
      const req = getCardUpgradeReq(level);
      if (count < req.copies || snap.game.cookies < req.coins) {
        return { state: snap, effects };
      }
      effects.push({ type: 'PLAY_SOUND', sound: 'buy' });
      return {
        state: {
          ...snap,
          game: {
            ...snap.game,
            cookies: snap.game.cookies - req.coins,
            collectedCards: {
              ...(snap.game.collectedCards || {}),
              [cmd.cardId]: count - (req.copies - 1),
            },
            cardLevels: { ...(snap.game.cardLevels || {}), [cmd.cardId]: level + 1 },
          },
        },
        effects,
      };
    }

    case 'EQUIP_GEAR': {
      const item = (snap.game.equipmentInventory || []).find((g) => g.id === cmd.itemId);
      if (!item) return { state: snap, effects };
      effects.push({ type: 'PLAY_SOUND', sound: 'buy' });
      return {
        state: {
          ...snap,
          game: {
            ...snap.game,
            equippedGear: { ...(snap.game.equippedGear || {}), [item.slot]: item.id },
          },
        },
        effects,
      };
    }

    case 'SALVAGE_GEAR': {
      const item = (snap.game.equipmentInventory || []).find((g) => g.id === cmd.itemId);
      if (!item || Object.values(snap.game.equippedGear || {}).includes(item.id)) {
        return { state: snap, effects };
      }
      const coins = getEquipmentSalvageCoins(item);
      effects.push({ type: 'PLAY_SOUND', sound: 'buy' });
      return {
        state: {
          ...snap,
          game: {
            ...snap.game,
            cookies: snap.game.cookies + coins,
            coinCount: (snap.game.coinCount || 0) + coins,
            totalCookiesRun: snap.game.totalCookiesRun + coins,
            totalCookiesAllTime: snap.game.totalCookiesAllTime + coins,
            equipmentInventory: (snap.game.equipmentInventory || []).filter(
              (g) => g.id !== item.id
            ),
          },
        },
        effects,
      };
    }

    case 'BUY_BUILDING': {
      const def = BUILDINGS.find((b) => b.id === cmd.buildingId);
      if (!def) return { state: snap, effects };
      const owned = snap.game.buildings[cmd.buildingId] || 0;
      const cost = getBuildingCost(def.baseCost, owned, cmd.amount);
      if (snap.game.cookies < cost) return { state: snap, effects };
      effects.push({ type: 'PLAY_SOUND', sound: 'buy' });
      return {
        state: {
          ...snap,
          game: {
            ...snap.game,
            cookies: snap.game.cookies - cost,
            buildings: { ...snap.game.buildings, [cmd.buildingId]: owned + cmd.amount },
          },
        },
        effects,
      };
    }

    case 'BUY_UPGRADE': {
      const def = UPGRADES.find((u) => u.id === cmd.upgradeId);
      if (!def || snap.game.upgrades.includes(cmd.upgradeId) || snap.game.cookies < def.cost) {
        return { state: snap, effects };
      }
      effects.push({ type: 'PLAY_SOUND', sound: 'buy' });
      return {
        state: {
          ...snap,
          game: {
            ...snap.game,
            cookies: snap.game.cookies - def.cost,
            upgrades: [...snap.game.upgrades, cmd.upgradeId],
          },
        },
        effects,
      };
    }

    case 'SET_SESSION_TARGET': {
      const safeCount = Math.max(1, Math.min(20, cmd.count));
      return {
        state: { ...snap, game: { ...snap.game, sessionTarget: safeCount } },
        effects,
      };
    }

    case 'ASCEND': {
      const totalPotential = getTotalPotentialPrestigeChips(snap.game.totalCookiesAllTime);
      const pending = Math.max(0, totalPotential - snap.game.prestigeChips);
      if (pending <= 0) return { state: snap, effects };
      effects.push({ type: 'PLAY_SOUND', sound: 'golden' });
      const base = createInitialGameState();
      return {
        state: {
          ...snap,
          game: {
            ...base,
            totalCookiesAllTime: snap.game.totalCookiesAllTime,
            coinCount: snap.game.coinCount,
            keyCount: snap.game.keyCount,
            collectedGems: snap.game.collectedGems,
            collectedCards: snap.game.collectedCards,
            cardLevels: snap.game.cardLevels,
            equippedMinions: snap.game.equippedMinions,
            equipmentInventory: snap.game.equipmentInventory,
            equippedGear: snap.game.equippedGear,
            totalKeystrokes: snap.game.totalKeystrokes,
            totalMisses: snap.game.totalMisses,
            totalWordsCompleted: snap.game.totalWordsCompleted,
            maxCombo: snap.game.maxCombo,
            maxKps: snap.game.maxKps,
            achievements: snap.game.achievements,
            prestigeChips: snap.game.prestigeChips + pending,
            prestigeCount: snap.game.prestigeCount + 1,
            goldenClicked: snap.game.goldenClicked,
            soundEnabled: snap.game.soundEnabled,
            reducedFx: snap.game.reducedFx,
            selectedCategory: snap.game.selectedCategory,
            lastSavedAt: Date.now(),
          },
          battle: { ...snap.battle, buffs: [] },
        },
        effects,
      };
    }

    case 'TOGGLE_SOUND':
      return {
        state: { ...snap, game: { ...snap.game, soundEnabled: !snap.game.soundEnabled } },
        effects,
      };

    case 'TOGGLE_REDUCED_FX':
      return {
        state: { ...snap, game: { ...snap.game, reducedFx: !snap.game.reducedFx } },
        effects,
      };

    case 'IMPORT_SAVE': {
      effects.push({ type: 'SAVE_GAME', game: cmd.merged });
      return { state: { ...snap, game: cmd.merged }, effects };
    }

    case 'HARD_RESET': {
      effects.push({ type: 'CANCEL_TURN_TIMERS' });
      effects.push({ type: 'CLEAR_SAVE' });
      return {
        state: {
          ...snap,
          game: { ...createInitialGameState(), lastSavedAt: cmd.now },
          battle: { ...snap.battle, buffs: [], gamePhase: 'hub', sessionSummary: null },
        },
        effects,
      };
    }

    default:
      return { state: snap, effects };
  }
}
