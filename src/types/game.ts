import { EggRarityId } from '../data/eggs';

export type WordCategory = 'general' | 'speed' | 'chaos' | 'english';

export interface WordItem {
  id: string;
  display: string;
  reading: string; // hiragana for Japanese, or plain ASCII for English
  category: WordCategory;
  isEnglish?: boolean;
}

export interface BuildingDef {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  baseCost: number;
  basePps: number;
  emoji: string;
  image?: string;
  mangaQuote: string;
}

export interface UpgradeDef {
  id: string;
  name: string;
  description: string;
  flavor: string;
  cost: number;
  icon: string;
  unlockCondition: (state: GameState) => boolean;
  effectType: 'click_mult' | 'building_mult' | 'global_mult' | 'combo_cap' | 'golden_freq';
  targetBuildingId?: string;
  multiplier: number;
}

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  icon: string;
  condition: (state: GameState) => boolean;
}

export interface ActiveBuff {
  id: string;
  name: string;
  description: string;
  type: 'pps_mult' | 'click_mult';
  multiplier: number;
  remainingMs: number;
  totalMs: number;
}

export interface FloatingText {
  id: number;
  text: string;
  subText?: string;
  x: number;
  y: number;
  color: string;
  isBig?: boolean;
  variant?: 'damage' | 'crit' | 'enemy-hit';
}

export interface EggCoinParticle {
  id: number;
  startX: number;
  startY: number;
  originX?: number;
  originY?: number;
  dx: number;
  peakY: number;
  endY: number;
  scale: number;
  duration: number;
}

export interface ShellShard {
  id: number;
  startX: number;
  startY: number;
  originX?: number;
  originY?: number;
  dx: number;
  peakY: number;
  endY: number;
  rot: number;
  size: number;
  shapeIdx: number;
  duration: number;
}

export interface SkyRainItem {
  id: number;
  kind: 'coin' | 'gem';
  color?: string;
  highlightColor?: string;
  x: number;
  duration: number;
  scale: number;
}

export interface SessionSummary {
  wordsCompleted: number;
  durationSec: number;
  kps: number;
  accuracy: number;
  keystrokes: number;
  misses: number;
  maxCombo: number;
  coinsEarned: number;
  gemsEarned: number;
  keysEarned: number;
  eggsHatched: number;
  isNewBestKps: boolean;
}

export type EggSize = 'small' | 'medium' | 'boss';

export type EggWeakness = 'none' | 'rapid' | 'breaker' | 'aoe' | 'treasure';

export interface HordeEgg {
  id: number;
  size: EggSize;
  rarity: EggRarityId;
  name: string;
  weakness: EggWeakness;
  hp: number;
  maxHp: number;
  def: number;
  spd: number;
  atk: number;
  attackIntervalMs: number;
  attackProgress: number; // 0..1
  isLunging?: boolean;
  isShattered?: boolean;
  hatchedPrize?: {
    prizeType: 'coin' | 'gem' | 'key';
    gemColor?: string;
    rewardText: string;
  };
}

export type EquipmentSlot = 'weapon' | 'armor' | 'charm';

export type EquipmentRarity = 'common' | 'magic' | 'rare' | 'legendary' | 'mythic';

export interface EquipmentItem {
  id: string;
  name: string;
  slot: EquipmentSlot;
  rarity: EquipmentRarity;
  icon: string;
  atk: number;
  def: number;
  hp: number;
  spd: number;
  critChance: number; // percentage 0..100
  splashPct: number; // percentage 0..100
  coinBonusPct: number; // percentage
  flavor: string;
}

export interface GameState {
  cookies: number;
  totalCookiesRun: number;
  totalCookiesAllTime: number;
  coinCount: number;
  keyCount: number;
  currentEggRarity: EggRarityId;
  eggProgress: number;
  eggTarget: number;
  eggsHatched: number;
  sessionTarget: number;
  bestSessionKps: number;
  sessionsCompleted: number;
  collectedGems: Record<string, number>;
  collectedCards: Record<string, number>;
  cardLevels?: Record<string, number>;
  equippedMinions?: string[];
  playerHp?: number;
  equipmentInventory?: EquipmentItem[];
  equippedGear?: Partial<Record<EquipmentSlot, string>>;
  collectedBills?: Record<string, number>;
  senbeiCount?: number;
  rareSenbei?: Record<string, number>;
  totalKeystrokes: number;
  totalMisses: number;
  totalWordsCompleted: number;
  currentCombo: number;
  maxCombo: number;
  maxKps: number;
  buildings: Record<string, number>;
  upgrades: string[];
  achievements: string[];
  prestigeChips: number;
  prestigeCount: number;
  goldenClicked: number;
  soundEnabled: boolean;
  reducedFx: boolean;
  selectedCategory: WordCategory;
  lastSavedAt: number;
}
