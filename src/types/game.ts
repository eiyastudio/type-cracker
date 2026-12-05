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
}

export interface EggCoinParticle {
  id: number;
  startX: number;
  startY: number;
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
