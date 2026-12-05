export interface CardDef {
  id: string;
  name: string;
  category: 'ババア' | 'モンスター';
  rarity: 'N' | 'R' | 'SR' | 'SSR' | 'UR';
  image: string;
  atk: number;
  spd: number;
  bonusPercent: number;
  flavor: string;
  frameColor: string;
  weight: number;
}

export const CARDS: CardDef[] = [
  {
    id: 'card_babaa_tired',
    name: '寝起きのババア',
    category: 'ババア',
    rarity: 'N',
    image: '/assets/babaa-tired.png',
    atk: 120,
    spd: 80,
    bonusPercent: 5,
    flavor: '「お茶…まだかのう…」と言いながら意外と指は動く。',
    frameColor: '#9ca3af',
    weight: 40,
  },
  {
    id: 'card_monster_slime',
    name: '老眼鏡スライム',
    category: 'モンスター',
    rarity: 'N',
    image: '/assets/monster-slime.png',
    atk: 180,
    spd: 140,
    bonusPercent: 8,
    flavor: '文字を拡大して読むのが得意なプルプルモンスター。',
    frameColor: '#38bdf8',
    weight: 32,
  },
  {
    id: 'card_monster_cat',
    name: 'キーボード踏みネコ',
    category: 'モンスター',
    rarity: 'N',
    image: '/assets/monster-cat.png',
    atk: 210,
    spd: 280,
    bonusPercent: 10,
    flavor: '「にゃーん！」とキーボードの上を走り回り、謎のコンボを叩き出す。',
    frameColor: '#a78bfa',
    weight: 30,
  },
  {
    id: 'card_babaa_spirited',
    name: '気合の伝説ババア',
    category: 'ババア',
    rarity: 'R',
    image: '/assets/babaa.png',
    atk: 450,
    spd: 520,
    bonusPercent: 15,
    flavor: '「オラオラオラァ！！」気合だけで世界を震わせる。',
    frameColor: '#f97316',
    weight: 22,
  },
  {
    id: 'card_babaa_skate',
    name: '爆走スケボーババア',
    category: 'ババア',
    rarity: 'R',
    image: '/assets/babaa-skate.png',
    atk: 580,
    spd: 720,
    bonusPercent: 18,
    flavor: '「ワシの青春はこれからじゃ！」銀河の風を切る最速のお婆ちゃん。',
    frameColor: '#22d3ee',
    weight: 20,
  },
  {
    id: 'card_monster_golem',
    name: 'アメジスト・タマゴゴーレム',
    category: 'モンスター',
    rarity: 'R',
    image: '/assets/monster-golem.png',
    atk: 740,
    spd: 420,
    bonusPercent: 20,
    flavor: '割れかけた卵の殻と紫水晶が合体した、固くて頼もしい守り神。',
    frameColor: '#818cf8',
    weight: 18,
  },
  {
    id: 'card_monster_dragon',
    name: '激辛せんべいドラゴン',
    category: 'モンスター',
    rarity: 'SR',
    image: '/assets/monster-dragon.png',
    atk: 980,
    spd: 760,
    bonusPercent: 25,
    flavor: 'パリッと香ばしい鱗を持つ、子供たちに大人気の竜。',
    frameColor: '#ef4444',
    weight: 12,
  },
  {
    id: 'card_babaa_golden',
    name: '黄金ババア',
    category: 'ババア',
    rarity: 'SR',
    image: '/assets/golden-babaa.png',
    atk: 1500,
    spd: 1400,
    bonusPercent: 35,
    flavor: '全身が純金でできている眩しすぎるお婆ちゃん。',
    frameColor: '#eab308',
    weight: 8,
  },
  {
    id: 'card_babaa_dj',
    name: '銀河DJババア',
    category: 'ババア',
    rarity: 'SR',
    image: '/assets/babaa-dj.png',
    atk: 1950,
    spd: 2400,
    bonusPercent: 40,
    flavor: '「フィーバータイムじゃよ♪」ノリノリのビートで指を加速させる。',
    frameColor: '#c084fc',
    weight: 9,
  },
  {
    id: 'card_babaa_awakened',
    name: '雷神・覚醒ババア',
    category: 'ババア',
    rarity: 'SSR',
    image: '/assets/babaa-awakened.png',
    atk: 3200,
    spd: 4100,
    bonusPercent: 60,
    flavor: '限界を突破し、稲妻の速度で空間を叩き割る。',
    frameColor: '#06b6d4',
    weight: 4,
  },
  {
    id: 'card_monster_phoenix',
    name: '星屑のフェニックス',
    category: 'モンスター',
    rarity: 'SSR',
    image: '/assets/monster-phoenix.png',
    atk: 4200,
    spd: 4800,
    bonusPercent: 70,
    flavor: '伝説の卵から羽ばたき、銀河の星々を翼にまとう不死鳥。',
    frameColor: '#f472b6',
    weight: 5,
  },
  {
    id: 'card_babaa_cosmic',
    name: '宇宙創造神ババア',
    category: 'ババア',
    rarity: 'UR',
    image: '/assets/babaa-cosmic.png',
    atk: 9999,
    spd: 9999,
    bonusPercent: 120,
    flavor: '銀河の彼方からすべてのタイパーを見守る究極の存在。',
    frameColor: '#e879f9',
    weight: 2,
  },
];

export function rollRandomCard(): CardDef {
  const totalWeight = CARDS.reduce((sum, c) => sum + c.weight, 0);
  let r = Math.random() * totalWeight;
  for (const c of CARDS) {
    r -= c.weight;
    if (r <= 0) return c;
  }
  return CARDS[0];
}
