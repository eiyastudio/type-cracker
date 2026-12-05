export interface GemDef {
  id: string;
  name: string;
  title: string;
  rarity: 'N' | 'R' | 'SR' | 'SSR' | 'GOD';
  color: string;
  highlightColor: string;
  description: string;
  coinValue: number;
  bonusPercent: number;
  weight: number;
}

export const GEMS: GemDef[] = [
  {
    id: 'gem_amber',
    name: '太陽の琥珀（アンバー）',
    title: '太古の輝き',
    rarity: 'N',
    color: '#f59e0b',
    highlightColor: '#fef3c7',
    description: '黄金色の樹液が長い時を経て固まった神秘の石。',
    coinValue: 100,
    bonusPercent: 2,
    weight: 42,
  },
  {
    id: 'gem_peridot',
    name: '森のペリドット',
    title: '希望の緑光',
    rarity: 'N',
    color: '#84cc16',
    highlightColor: '#ecfccb',
    description: '太陽の光を浴びるとひときわ鮮やかに輝く若葉の宝石。',
    coinValue: 150,
    bonusPercent: 3,
    weight: 36,
  },
  {
    id: 'gem_aquamarine',
    name: '人魚のアクアマリン',
    title: '清らかな海',
    rarity: 'R',
    color: '#06b6d4',
    highlightColor: '#cffafe',
    description: '透き通る海のように心が洗われる水色の宝石。',
    coinValue: 300,
    bonusPercent: 5,
    weight: 26,
  },
  {
    id: 'gem_amethyst',
    name: '星空のアメジスト',
    title: '神秘の紫水晶',
    rarity: 'R',
    color: '#a855f7',
    highlightColor: '#f3e8ff',
    description: '宇宙の夜空を閉じ込めたような気高い紫の宝石。',
    coinValue: 500,
    bonusPercent: 7,
    weight: 20,
  },
  {
    id: 'gem_emerald',
    name: '賢者のエメラルド',
    title: '知恵の結晶',
    rarity: 'R',
    color: '#10b981',
    highlightColor: '#d1fae5',
    description: '指先の動きが冴えわたると伝えられる深い緑の宝石。',
    coinValue: 800,
    bonusPercent: 10,
    weight: 15,
  },
  {
    id: 'gem_sapphire',
    name: '天空のサファイア',
    title: '蒼穹の守護石',
    rarity: 'SR',
    color: '#3b82f6',
    highlightColor: '#dbeafe',
    description: 'どこまでも澄み渡る空の力を宿した気高き青の宝石。',
    coinValue: 1500,
    bonusPercent: 15,
    weight: 10,
  },
  {
    id: 'gem_ruby',
    name: '紅蓮のルビー',
    title: '情熱の炎',
    rarity: 'SR',
    color: '#ef4444',
    highlightColor: '#fee2e2',
    description: '燃えるような闘志とコンボを呼ぶ真紅の宝石。',
    coinValue: 2500,
    bonusPercent: 20,
    weight: 7,
  },
  {
    id: 'gem_pink_diamond',
    name: '奇跡のピンクダイヤ',
    title: '桜色の伝説',
    rarity: 'SSR',
    color: '#ec4899',
    highlightColor: '#fce7f3',
    description: '何万個にひとつしか見つからない幻の桜色ダイヤモンド。',
    coinValue: 5000,
    bonusPercent: 35,
    weight: 4,
  },
  {
    id: 'gem_star_opal',
    name: '銀河のブラックオパール',
    title: '星雲を宿す石',
    rarity: 'SSR',
    color: '#6366f1',
    highlightColor: '#e0e7ff',
    description: '見る角度によって七色の宇宙が浮かび上がる奇跡の宝石。',
    coinValue: 10000,
    bonusPercent: 50,
    weight: 2,
  },
  {
    id: 'gem_cosmos_prism',
    name: '宇宙創造のプリズムダイヤ',
    title: '全宇宙至高の秘宝',
    rarity: 'GOD',
    color: '#fbbf24',
    highlightColor: '#ffffff',
    description: 'すべての光を束ねて輝く、神の卵から生まれた究極の宝石。',
    coinValue: 50000,
    bonusPercent: 100,
    weight: 1,
  },
];

export function rollRandomGem(): GemDef {
  const totalWeight = GEMS.reduce((sum, item) => sum + item.weight, 0);
  let r = Math.random() * totalWeight;
  for (const item of GEMS) {
    r -= item.weight;
    if (r <= 0) return item;
  }
  return GEMS[0];
}
