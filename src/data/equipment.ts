import { EquipmentItem, EquipmentRarity, EquipmentSlot } from '../types/game';

export const EQUIPMENT_RARITY_META: Record<
  EquipmentRarity,
  { label: string; color: string; mult: number; weight: number; salvage: number }
> = {
  common: { label: 'コモン', color: '#94a3b8', mult: 1.0, weight: 48, salvage: 45 },
  magic: { label: 'マジック', color: '#38bdf8', mult: 1.6, weight: 28, salvage: 120 },
  rare: { label: 'レア', color: '#facc15', mult: 2.4, weight: 15, salvage: 280 },
  legendary: { label: 'レジェンド', color: '#f97316', mult: 3.8, weight: 7, salvage: 650 },
  mythic: { label: 'ミシック', color: '#e879f9', mult: 6.0, weight: 2, salvage: 1600 },
};

const SLOT_TEMPLATES: Record<
  EquipmentSlot,
  Array<{ name: string; icon: string; flavor: string }>
> = {
  weapon: [
    { name: '星屑のキーボード剣', icon: '⌨️', flavor: '打鍵の衝撃波で卵の殻を叩き割る武器。' },
    { name: '銀河の連打ハンマー', icon: '🔨', flavor: 'どんなに硬いボス卵も粉砕する重い一撃。' },
    { name: '青紫のプラズマ爪', icon: '⚡', flavor: '光の速さで連続斬撃を叩き込む。' },
    { name: '彗星のババアステッキ', icon: '🪄', flavor: '周囲の卵にも星屑の余波を飛ばす魔法杖。' },
  ],
  armor: [
    { name: '宇宙騎士の殻よろい', icon: '🛡️', flavor: '卵の体当たりをしっかり受け止める頑丈な盾。' },
    { name: '星雲のマント', icon: '🧥', flavor: '軽い身のこなしで攻撃をいなしHPも増やす。' },
    { name: '神殿の守護プレート', icon: '🦺', flavor: '神秘の結界でダメージを大きく軽減する。' },
  ],
  charm: [
    { name: '招きネコの鈴', icon: '🔔', flavor: '会心の一撃とお宝ドロップを呼び込むお守り。' },
    { name: '無限コンボの指輪', icon: '💍', flavor: '指先の集中力を研ぎ澄ましSPDを高める。' },
    { name: '黄金卵のペンダント', icon: '📿', flavor: 'コインと宝石の輝きを引き寄せる秘宝。' },
  ],
};

const PREFIXES: Record<EquipmentRarity, string[]> = {
  common: ['古びた', 'かけだしの', '素朴な'],
  magic: ['輝く', '鋭い', '疾風の'],
  rare: ['蒼穹の', '烈火の', '熟練の'],
  legendary: ['伝説の', '覇王の', '覚醒せし'],
  mythic: ['宇宙創世の', '神話の', '究極の'],
};

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function rollRarity(luckMult = 1): EquipmentRarity {
  const entries = Object.entries(EQUIPMENT_RARITY_META) as Array<
    [EquipmentRarity, (typeof EQUIPMENT_RARITY_META)[EquipmentRarity]]
  >;
  const adjusted = entries.map(([id, meta]) => ({
    id,
    weight: id === 'common' ? meta.weight : meta.weight * luckMult,
  }));
  const total = adjusted.reduce((s, e) => s + e.weight, 0);
  let r = Math.random() * total;
  for (const e of adjusted) {
    r -= e.weight;
    if (r <= 0) return e.id;
  }
  return 'common';
}

export function createStarterWeapon(): EquipmentItem {
  return {
    id: 'gear_starter_weapon',
    name: '見習いの光キーボード',
    slot: 'weapon',
    rarity: 'common',
    icon: '⌨️',
    atk: 12,
    def: 0,
    hp: 0,
    spd: 5,
    critChance: 5,
    splashPct: 0,
    coinBonusPct: 0,
    flavor: '冒険の始まりに託された基本のキーボード武器。',
  };
}

export function rollEquipmentItem(luckMult = 1): EquipmentItem {
  const slots: EquipmentSlot[] = ['weapon', 'armor', 'charm'];
  const slot = pick(slots);
  const rarity = rollRarity(luckMult);
  const meta = EQUIPMENT_RARITY_META[rarity];
  const tpl = pick(SLOT_TEMPLATES[slot]);
  const prefix = pick(PREFIXES[rarity]);
  const rollVar = () => 0.85 + Math.random() * 0.35;

  let atk = 0;
  let def = 0;
  let hp = 0;
  let spd = 0;
  let critChance = 0;
  let splashPct = 0;
  let coinBonusPct = 0;

  if (slot === 'weapon') {
    atk = Math.round(18 * meta.mult * rollVar());
    spd = Math.round(8 * meta.mult * rollVar());
    critChance = Math.min(35, Math.round((4 + Math.random() * 6) * (0.8 + meta.mult * 0.25)));
    if (rarity !== 'common' && Math.random() < 0.65) {
      splashPct = Math.min(60, Math.round((15 + Math.random() * 15) * (0.7 + meta.mult * 0.2)));
    }
  } else if (slot === 'armor') {
    def = Math.round(5 * meta.mult * rollVar());
    hp = Math.round(35 * meta.mult * rollVar());
    if (Math.random() < 0.5) {
      spd = Math.round(4 * meta.mult * rollVar());
    }
  } else {
    spd = Math.round(10 * meta.mult * rollVar());
    critChance = Math.min(30, Math.round((5 + Math.random() * 7) * (0.8 + meta.mult * 0.2)));
    coinBonusPct = Math.round(12 * meta.mult * rollVar());
    if (Math.random() < 0.5) {
      atk = Math.round(8 * meta.mult * rollVar());
    }
  }

  return {
    id: `gear_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: `${prefix}${tpl.name}`,
    slot,
    rarity,
    icon: tpl.icon,
    atk,
    def,
    hp,
    spd,
    critChance,
    splashPct,
    coinBonusPct,
    flavor: tpl.flavor,
  };
}

export function getEquipmentSalvageCoins(item: EquipmentItem): number {
  return EQUIPMENT_RARITY_META[item.rarity].salvage;
}
