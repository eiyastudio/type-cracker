import { BUILDINGS } from '../data/buildings';
import { CARDS } from '../data/cards';
import { GEMS } from '../data/gems';
import { UPGRADES } from '../data/upgrades';
import { ActiveBuff, GameState } from '../types/game';

const COST_GROWTH = 1.15;

export function getBuildingCost(baseCost: number, owned: number, amount = 1): number {
  if (amount <= 0) return 0;
  if (amount === 1) {
    return Math.ceil(baseCost * Math.pow(COST_GROWTH, owned));
  }
  const first = baseCost * Math.pow(COST_GROWTH, owned);
  const sum = first * ((Math.pow(COST_GROWTH, amount) - 1) / (COST_GROWTH - 1));
  return Math.ceil(sum);
}

export function getMaxComboCap(state: GameState): number {
  let cap = 10;
  for (const upg of UPGRADES) {
    if (upg.effectType === 'combo_cap' && state.upgrades.includes(upg.id)) {
      cap = Math.max(cap, upg.multiplier);
    }
  }
  return cap;
}

export function getComboMultiplier(combo: number, state: GameState): number {
  const cap = getMaxComboCap(state);
  const bonus = Math.floor(combo / 5) * 0.5;
  return Math.min(cap, 1 + bonus);
}

export function getBuildingSinglePps(buildingId: string, state: GameState): number {
  const def = BUILDINGS.find((b) => b.id === buildingId);
  if (!def) return 0;
  let mult = 1;
  for (const upg of UPGRADES) {
    if (
      upg.effectType === 'building_mult' &&
      upg.targetBuildingId === buildingId &&
      state.upgrades.includes(upg.id)
    ) {
      mult *= upg.multiplier;
    }
  }
  return def.basePps * mult;
}

export function getGemBonusMultiplier(state: GameState): number {
  let bonusPct = 0;
  for (const gem of GEMS) {
    const count = state.collectedGems?.[gem.id] || 0;
    if (count > 0) {
      // First gem grants full bonusPercent, duplicates grant +1% each
      bonusPct += gem.bonusPercent + (count - 1);
    }
  }
  return 1 + bonusPct / 100;
}

export function getCardBonusMultiplier(state: GameState): number {
  let bonusPct = 0;
  for (const card of CARDS) {
    const count = state.collectedCards?.[card.id] || 0;
    if (count > 0) {
      bonusPct += card.bonusPercent + (count - 1) * 2;
    }
  }
  return 1 + bonusPct / 100;
}

export function getGlobalMultiplier(state: GameState, buffs: ActiveBuff[]): number {
  // Milk / Achievements bonus: +4% per achievement
  let mult = 1 + state.achievements.length * 0.04;

  // Gem & Card collection bonuses
  mult *= getGemBonusMultiplier(state);
  mult *= getCardBonusMultiplier(state);

  // Prestige chips: +10% per chip
  mult *= 1 + state.prestigeChips * 0.1;

  // Global upgrades
  for (const upg of UPGRADES) {
    if (upg.effectType === 'global_mult' && state.upgrades.includes(upg.id)) {
      mult *= upg.multiplier;
    }
  }

  // Active PPS buffs
  for (const buff of buffs) {
    if (buff.type === 'pps_mult') {
      mult *= buff.multiplier;
    }
  }

  return mult;
}

export function getTotalPps(state: GameState, buffs: ActiveBuff[]): number {
  let base = 0;
  for (const b of BUILDINGS) {
    const count = state.buildings[b.id] || 0;
    if (count > 0) {
      base += count * getBuildingSinglePps(b.id, state);
    }
  }
  return base * getGlobalMultiplier(state, buffs);
}

export function getBaseClickPower(state: GameState, totalPps: number): number {
  let mult = 1;
  for (const upg of UPGRADES) {
    if (upg.effectType === 'click_mult' && state.upgrades.includes(upg.id)) {
      mult *= upg.multiplier;
    }
  }
  // Manual typing always scales with 3% of current PPS so active play stays rewarding
  return mult + totalPps * 0.03;
}

export function getEffectiveClickPower(
  state: GameState,
  buffs: ActiveBuff[],
  totalPps: number
): number {
  let power = getBaseClickPower(state, totalPps);
  power *= getComboMultiplier(state.currentCombo, state);

  for (const buff of buffs) {
    if (buff.type === 'click_mult') {
      power *= buff.multiplier;
    }
  }
  return power;
}

export function getGoldenFrequencyMultiplier(state: GameState): number {
  let mult = 1;
  for (const upg of UPGRADES) {
    if (upg.effectType === 'golden_freq' && state.upgrades.includes(upg.id)) {
      mult *= upg.multiplier;
    }
  }
  return mult;
}

export function getTotalPotentialPrestigeChips(totalCookiesAllTime: number): number {
  if (totalCookiesAllTime < 1_000_000) return 0;
  return Math.floor(Math.cbrt(totalCookiesAllTime / 1_000_000));
}
