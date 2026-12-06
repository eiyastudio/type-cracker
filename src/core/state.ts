import { MinionTrait } from '../data/cards';
import { EGG_RARITIES } from '../data/eggs';
import { createStarterWeapon } from '../data/equipment';
import { WORDS } from '../data/words';
import { spawnEggHorde } from '../engine/gameMath';
import { TypingSession } from '../engine/romaji';
import {
  ActiveBuff,
  EggCoinParticle,
  FloatingText,
  GameState,
  HordeEgg,
  SessionSummary,
  ShellShard,
  SkyRainItem,
  WordCategory,
  WordItem,
} from '../types/game';

export const SESSION_EGGS_TARGET = 10;
export const SAVE_KEY = 'type_clicker_save_v1';

export const IS_LOCALHOST =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

export interface GoldenEventState {
  id: number;
  x: number;
  y: number;
  bonusWord: string;
  typedIndex: number;
  expiresAt: number;
}

export interface SessionTracker {
  wordsDone: number;
  startTime: number | null;
  keystrokes: number;
  misses: number;
  maxCombo: number;
  coinsEarned: number;
  gemsEarned: number;
  keysEarned: number;
  eggsHatched: number;
  currentWordMisses: number;
}

export interface HatchedInfo {
  id: number;
  prizeType: 'coin' | 'gem' | 'key';
  gemColor?: string;
  bonusCoins: number;
  gotKey: boolean;
  rewardText: string;
  originX?: number;
  originY?: number;
}

export interface MinionAttackFx {
  id: number;
  cardId: string;
  trait: MinionTrait;
  targetEggId: number;
  dashDx: number;
  dashDy: number;
}

export interface BattleState {
  gamePhase: 'hub' | 'battle';
  turnPhase: 'typing' | 'attacking' | 'enemy_turn';
  hordeEggs: HordeEgg[];
  selectedEggId: number;
  currentWord: WordItem;
  typingSession: TypingSession;
  typingRevision: number;
  wordStartTime: number;
  buffs: ActiveBuff[];
  keyTimestamps: number[];
  lastActiveTypeAt: number;
  currentKps: number;
  haloOpacity: number;
  goldenEvent: GoldenEventState | null;
  sessionEggsDone: number;
  sessionSummary: SessionSummary | null;
  isVictoryLinger: boolean;
  sessionEnding: boolean;
  sessionTracker: SessionTracker;
  healStreak: number;
  healCooldown: number;
  nextFxId: number;
  eggLungeUntil: Record<number, number>;
}

export interface FxState {
  floatingTexts: FloatingText[];
  eggCoins: EggCoinParticle[];
  shellShards: ShellShard[];
  skyRain: SkyRainItem[];
  missShake: boolean;
  cookiePulse: boolean;
  playerHitFlash: boolean;
  minionPulseId: string | null;
  minionAttackFx: MinionAttackFx | null;
  justHatchedInfo: HatchedInfo | null;
  achievementToast: string | null;
}

export interface AppSnapshot {
  game: GameState;
  battle: BattleState;
  fx: FxState;
}

export function createInitialGameState(): GameState {
  return {
    cookies: 0,
    totalCookiesRun: 0,
    totalCookiesAllTime: 0,
    coinCount: 0,
    keyCount: 0,
    currentEggRarity: 'normal',
    eggProgress: 0,
    eggTarget: 5,
    eggsHatched: 0,
    sessionTarget: SESSION_EGGS_TARGET,
    bestSessionKps: 0,
    sessionsCompleted: 0,
    collectedGems: {},
    collectedCards: { card_babaa_tired: 1 },
    cardLevels: {},
    equippedMinions: ['card_babaa_tired'],
    playerHp: 100,
    equipmentInventory: [createStarterWeapon()],
    equippedGear: { weapon: 'gear_starter_weapon' },
    totalKeystrokes: 0,
    totalMisses: 0,
    totalWordsCompleted: 0,
    currentCombo: 0,
    maxCombo: 0,
    maxKps: 0,
    buildings: {},
    upgrades: [],
    achievements: [],
    prestigeChips: 0,
    prestigeCount: 0,
    goldenClicked: 0,
    soundEnabled: true,
    reducedFx: false,
    selectedCategory: 'general',
    lastSavedAt: Date.now(),
  };
}

export function loadSavedGameState(): GameState {
  const initial = createInitialGameState();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return initial;
    const parsed = JSON.parse(raw) as Partial<GameState>;
    const rarity = parsed.currentEggRarity ?? 'normal';
    const expectedTarget = (EGG_RARITIES[rarity] ?? EGG_RARITIES.normal).targetWords;
    const parsedTarget = parsed.sessionTarget;
    const normalizedSessionTarget =
      typeof parsedTarget === 'number' && parsedTarget >= 5 && parsedTarget <= 20
        ? parsedTarget
        : SESSION_EGGS_TARGET;
    const inv =
      Array.isArray(parsed.equipmentInventory) && parsed.equipmentInventory.length > 0
        ? parsed.equipmentInventory
        : [createStarterWeapon()];
    const gear = parsed.equippedGear ?? { weapon: inv[0]?.id };
    const loadedCards = parsed.collectedCards ?? {};
    const hasAnyCard = Object.values(loadedCards).some((c) => c > 0);
    const normalizedCards = hasAnyCard ? loadedCards : { card_babaa_tired: 1 };
    const loadedEquipped = Array.isArray(parsed.equippedMinions) ? parsed.equippedMinions : [];
    const normalizedEquipped =
      loadedEquipped.length > 0 ? loadedEquipped : ['card_babaa_tired'];

    return {
      ...initial,
      ...parsed,
      eggTarget: expectedTarget,
      eggProgress: Math.min(parsed.eggProgress ?? 0, expectedTarget - 1),
      sessionTarget: normalizedSessionTarget,
      buildings: parsed.buildings ?? {},
      collectedGems: parsed.collectedGems ?? {},
      collectedCards: normalizedCards,
      cardLevels: parsed.cardLevels ?? {},
      equippedMinions: normalizedEquipped,
      playerHp: typeof parsed.playerHp === 'number' ? parsed.playerHp : 100,
      equipmentInventory: inv,
      equippedGear: gear,
      upgrades: Array.isArray(parsed.upgrades) ? parsed.upgrades : [],
      achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
    };
  } catch {
    return initial;
  }
}

export function pickRandomWord(_category: WordCategory, excludeId?: string): WordItem {
  const candidates = WORDS.length > 1 ? WORDS.filter((w) => w.id !== excludeId) : WORDS;
  return candidates[Math.floor(Math.random() * candidates.length)] ?? WORDS[0];
}

export function createEmptyTracker(): SessionTracker {
  return {
    wordsDone: 0,
    startTime: null,
    keystrokes: 0,
    misses: 0,
    maxCombo: 0,
    coinsEarned: 0,
    gemsEarned: 0,
    keysEarned: 0,
    eggsHatched: 0,
    currentWordMisses: 0,
  };
}

export function createInitialSnapshot(): AppSnapshot {
  const game = loadSavedGameState();
  const initialWord = pickRandomWord(game.selectedCategory);
  const initialHorde = spawnEggHorde(game.sessionTarget || SESSION_EGGS_TARGET, game.eggsHatched || 0);
  return {
    game,
    battle: {
      gamePhase: 'hub',
      turnPhase: 'typing',
      hordeEggs: initialHorde,
      selectedEggId: initialHorde[0]?.id ?? 0,
      currentWord: initialWord,
      typingSession: new TypingSession(initialWord.reading, initialWord.isEnglish),
      typingRevision: 0,
      wordStartTime: Date.now(),
      buffs: [],
      keyTimestamps: [],
      lastActiveTypeAt: 0,
      currentKps: 0,
      haloOpacity: 0,
      goldenEvent: null,
      sessionEggsDone: 0,
      sessionSummary: null,
      isVictoryLinger: false,
      sessionEnding: false,
      sessionTracker: createEmptyTracker(),
      healStreak: 0,
      healCooldown: 0,
      nextFxId: 1,
      eggLungeUntil: {},
    },
    fx: {
      floatingTexts: [],
      eggCoins: [],
      shellShards: [],
      skyRain: [],
      missShake: false,
      cookiePulse: false,
      playerHitFlash: false,
      minionPulseId: null,
      minionAttackFx: null,
      justHatchedInfo: null,
      achievementToast: null,
    },
  };
}
