import { BUILDINGS } from '../data/buildings';
import { CARDS, getCardEffectiveStats } from '../data/cards';
import { EGG_RARITIES, EggRarityId, rollEggRarity } from '../data/eggs';
import { GEMS } from '../data/gems';
import { UPGRADES } from '../data/upgrades';
import {
  ActiveBuff,
  EggSize,
  EggWeakness,
  EquipmentItem,
  EquipmentSlot,
  GameState,
  HordeEgg,
} from '../types/game';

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
      const level = state.cardLevels?.[card.id] || 1;
      const eff = getCardEffectiveStats(card, level);
      bonusPct += eff.bonusPercent + (count - 1) * 2;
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

export interface PlayerBattleStats {
  maxHp: number;
  atk: number;
  def: number;
  spd: number;
  critChance: number;
  splashPct: number;
  coinBonusPct: number;
  equippedGear: Partial<Record<EquipmentSlot, EquipmentItem>>;
  equippedMinions: Array<{
    card: (typeof CARDS)[number];
    level: number;
    atk: number;
    spd: number;
  }>;
}

export function getPlayerBattleStats(state: GameState): PlayerBattleStats {
  const inv = state.equipmentInventory || [];
  const equippedIds = state.equippedGear || {};
  const equippedGear: Partial<Record<EquipmentSlot, EquipmentItem>> = {};
  for (const slot of ['weapon', 'armor', 'charm'] as EquipmentSlot[]) {
    const id = equippedIds[slot];
    if (id) {
      const found = inv.find((item) => item.id === id);
      if (found) equippedGear[slot] = found;
    }
  }

  let gearAtk = 0;
  let gearDef = 0;
  let gearHp = 0;
  let gearSpd = 0;
  let gearCrit = 0;
  let gearSplash = 0;
  let gearCoinBonus = 0;

  for (const item of Object.values(equippedGear)) {
    if (!item) continue;
    gearAtk += item.atk;
    gearDef += item.def;
    gearHp += item.hp;
    gearSpd += item.spd;
    gearCrit += item.critChance;
    gearSplash += item.splashPct;
    gearCoinBonus += item.coinBonusPct;
  }

  const equippedMinionIds = (state.equippedMinions || []).slice(0, 5);
  const equippedMinions: PlayerBattleStats['equippedMinions'] = [];
  let minionAtk = 0;
  let minionSpd = 0;
  let minionSplash = 0;
  let minionCoin = 0;

  for (const cid of equippedMinionIds) {
    const card = CARDS.find((c) => c.id === cid);
    if (!card || !(state.collectedCards?.[cid] > 0)) continue;
    const level = state.cardLevels?.[cid] || 1;
    const eff = getCardEffectiveStats(card, level);
    equippedMinions.push({ card, level, atk: eff.atk, spd: eff.spd });
    // Scale minion card stats nicely into egg-horde battle numbers
    minionAtk += Math.round(eff.atk * 0.045);
    minionSpd += Math.round(eff.spd * 0.03);
    if (card.trait === 'aoe') minionSplash += 22 + (level - 1) * 5;
    if (card.trait === 'treasure') minionCoin += 15 + (level - 1) * 5;
  }

  const upgradeBonus = state.upgrades.length * 4;
  return {
    maxHp: 100 + gearHp + state.achievements.length * 5,
    atk: 26 + upgradeBonus + gearAtk + minionAtk,
    def: 2 + gearDef,
    spd: 15 + gearSpd + minionSpd,
    critChance: Math.min(65, 6 + gearCrit),
    splashPct: Math.min(85, gearSplash + minionSplash),
    coinBonusPct: gearCoinBonus + minionCoin,
    equippedGear,
    equippedMinions,
  };
}

let nextHordeEggId = 1;

export function spawnEggHorde(remainingGoal: number, totalHatched: number): HordeEgg[] {
  const cap = Math.max(1, remainingGoal);
  const weaknesses: EggWeakness[] = ['rapid', 'breaker', 'aoe', 'treasure'];
  const scaleFactor = 1 + Math.min(2.5, totalHatched * 0.025);

  // Pick a varied wave archetype!
  // 0: Swarm of 4-5 small eggs
  // 1: Solo strong Boss egg
  // 2: Mixed squad (2-3 varied sizes)
  // 3: Twin medium guardians
  const roll = Math.random();
  let slots: Array<{ size: EggSize; forceRarity?: EggRarityId; hpBoost?: number }> = [];

  if (cap >= 4 && roll < 0.34) {
    const swarmCount = cap >= 5 && Math.random() < 0.55 ? 5 : 4;
    for (let i = 0; i < swarmCount; i++) {
      slots.push({ size: 'small' });
    }
  } else if (roll < 0.58 || cap === 1) {
    const bossRarity: EggRarityId =
      Math.random() < 0.12
        ? 'rainbow'
        : Math.random() < 0.35
          ? 'golden'
          : Math.random() < 0.75
            ? 'silver'
            : 'normal';
    slots.push({ size: 'boss', forceRarity: bossRarity, hpBoost: 1.45 });
  } else if (cap >= 3 && roll < 0.84) {
    slots = [{ size: 'small' }, { size: 'medium' }, { size: 'boss' }];
  } else {
    slots = [{ size: 'medium' }, { size: 'medium' }];
  }

  const eggs: HordeEgg[] = [];
  for (const slot of slots) {
    const size = slot.size;
    const rarity: EggRarityId =
      slot.forceRarity ??
      (size === 'boss'
        ? rollEggRarity()
        : size === 'medium' && Math.random() < 0.25
          ? 'silver'
          : 'normal');
    const rarityDef = EGG_RARITIES[rarity];
    const sizeMult = size === 'small' ? 0.48 : size === 'medium' ? 1.0 : 1.75;
    const rarityHpMult =
      rarity === 'rainbow' ? 2.2 : rarity === 'golden' ? 1.65 : rarity === 'silver' ? 1.25 : 1.0;

    const maxHp = Math.max(
      30,
      Math.round(90 * sizeMult * rarityHpMult * (slot.hpBoost ?? 1) * scaleFactor)
    );
    const def = Math.round(
      (size === 'small' ? 1 : size === 'medium' ? 5 : 12) *
        (rarity === 'normal' ? 1 : 1.3) *
        (1 + Math.min(1.0, totalHatched * 0.012))
    );
    const spd = size === 'small' ? 34 : size === 'medium' ? 20 : 14;
    const atk = Math.round(
      (size === 'small' ? 5 : size === 'medium' ? 9 : 15) * (rarity === 'normal' ? 1 : 1.2)
    );
    const attackIntervalMs = size === 'small' ? 3800 : size === 'medium' ? 5200 : 6600;
    const weakness: EggWeakness =
      size === 'small'
        ? 'rapid'
        : size === 'boss'
          ? weaknesses[Math.floor(Math.random() * weaknesses.length)]
          : Math.random() < 0.65
            ? weaknesses[Math.floor(Math.random() * weaknesses.length)]
            : 'none';

    const sizePrefix = size === 'small' ? 'ちび' : size === 'boss' ? 'ボス' : '';
    eggs.push({
      id: nextHordeEggId++,
      size,
      rarity,
      name: sizePrefix ? `${sizePrefix}${rarityDef.name}` : rarityDef.name,
      weakness,
      hp: maxHp,
      maxHp,
      def,
      spd,
      atk,
      attackIntervalMs,
      attackProgress: Math.random() * 0.35,
    });
  }
  return eggs;
}
