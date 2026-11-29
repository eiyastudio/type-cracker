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

export interface SenbeiParticle {
  id: number;
  emoji: string;
  dx: number;
  dy: number;
  rot: number;
  isRare: boolean;
}

export interface GameState {
  cookies: number;
  totalCookiesRun: number;
  totalCookiesAllTime: number;
  senbeiCount: number;
  rareSenbei: Record<string, number>;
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
