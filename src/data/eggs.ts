export type EggRarityId = 'normal' | 'silver' | 'golden' | 'rainbow';

export interface EggRarityDef {
  id: EggRarityId;
  name: string;
  badge: string;
  targetWords: number;
  coinMultiplier: number;
  gemRateMultiplier: number;
  keyChance: number; // 0..1
  weight: number;
  eggCssClass: string;
  auraClass: string;
}

export const EGG_RARITIES: Record<EggRarityId, EggRarityDef> = {
  normal: {
    id: 'normal',
    name: '普通の卵',
    badge: '🥚 普通の卵',
    targetWords: 5,
    coinMultiplier: 1,
    gemRateMultiplier: 1,
    keyChance: 0.22,
    weight: 64,
    eggCssClass: 'egg-rarity-normal',
    auraClass: 'stage-tired',
  },
  silver: {
    id: 'silver',
    name: '白銀の卵',
    badge: '🥈 白銀の卵 (鍵＆宝石UP!)',
    targetWords: 10,
    coinMultiplier: 2,
    gemRateMultiplier: 1.8,
    keyChance: 0.48,
    weight: 23,
    eggCssClass: 'egg-rarity-silver',
    auraClass: 'stage-awakened',
  },
  golden: {
    id: 'golden',
    name: '黄金の卵',
    badge: '🥇 黄金の卵 (激アツ!!)',
    targetWords: 15,
    coinMultiplier: 4,
    gemRateMultiplier: 3.0,
    keyChance: 0.78,
    weight: 10,
    eggCssClass: 'egg-rarity-golden',
    auraClass: 'stage-golden',
  },
  rainbow: {
    id: 'rainbow',
    name: '虹の伝説卵',
    badge: '🌈 虹の伝説卵 (超激レア!!)',
    targetWords: 30,
    coinMultiplier: 8,
    gemRateMultiplier: 5.0,
    keyChance: 1.0,
    weight: 3,
    eggCssClass: 'egg-rarity-rainbow',
    auraClass: 'stage-cosmic',
  },
};

export function rollEggRarity(): EggRarityId {
  const list = Object.values(EGG_RARITIES);
  const total = list.reduce((sum, item) => sum + item.weight, 0);
  let r = Math.random() * total;
  for (const item of list) {
    r -= item.weight;
    if (r <= 0) return item.id;
  }
  return 'normal';
}
