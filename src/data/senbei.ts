export interface RareSenbeiDef {
  id: string;
  name: string;
  rarity: 'R' | 'SR' | 'SSR' | 'GOD';
  emoji: string;
  description: string;
  bonusPercent: number; // Global PPS & Click bonus per unique kind (or stackable)
  weight: number;
}

export const RARE_SENBEI: RareSenbeiDef[] = [
  {
    id: 'zarame',
    name: 'ざらめ黄金煎餅',
    rarity: 'R',
    emoji: '🌟',
    description: 'キラキラの砂糖がまぶされた甘じょっぱい逸品。',
    bonusPercent: 5,
    weight: 45,
  },
  {
    id: 'nori',
    name: '特選・黒海苔巻き煎餅',
    rarity: 'R',
    emoji: '🍙',
    description: 'パリッパリの高級海苔が巻かれた王道煎餅。',
    bonusPercent: 5,
    weight: 40,
  },
  {
    id: 'matcha',
    name: '京都・特上抹茶煎餅',
    rarity: 'SR',
    emoji: '🍵',
    description: 'ババアが茶道で極めたほろ苦い大人の味。',
    bonusPercent: 10,
    weight: 22,
  },
  {
    id: 'habanero',
    name: '激辛デスソース煎餅',
    rarity: 'SR',
    emoji: '🔥',
    description: '口から火を噴く辛さでタイピング速度が倍増する気がする。',
    bonusPercent: 12,
    weight: 18,
  },
  {
    id: 'ireba',
    name: 'ババアの入れ歯型煎餅',
    rarity: 'SSR',
    emoji: '🦷',
    description: '何故か歯型がついている超縁起物（？）の珍煎餅。',
    bonusPercent: 25,
    weight: 8,
  },
  {
    id: 'diamond',
    name: 'ダイヤモンド煎餅',
    rarity: 'SSR',
    emoji: '💎',
    description: '硬すぎて歯が折れるが、持っているだけで運気爆上がり。',
    bonusPercent: 30,
    weight: 6,
  },
  {
    id: 'cosmic',
    name: '宇宙ビッグバン煎餅',
    rarity: 'GOD',
    emoji: '🌌',
    description: '138億年の歴史が凝縮された神の煎餅。口の中で銀河が弾ける。',
    bonusPercent: 100,
    weight: 2,
  },
];

export function rollRareSenbei(): RareSenbeiDef {
  const totalWeight = RARE_SENBEI.reduce((sum, item) => sum + item.weight, 0);
  let r = Math.random() * totalWeight;
  for (const item of RARE_SENBEI) {
    r -= item.weight;
    if (r <= 0) return item;
  }
  return RARE_SENBEI[0];
}
