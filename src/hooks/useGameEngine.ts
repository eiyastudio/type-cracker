import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ACHIEVEMENTS } from '../data/achievements';
import { BUILDINGS } from '../data/buildings';
import { CardDef, rollRandomCard } from '../data/cards';
import { EGG_RARITIES, EggRarityId, rollEggRarity } from '../data/eggs';
import { getSenbeiEvolution } from '../data/evolution';
import { rollRandomGem } from '../data/gems';
import { UPGRADES } from '../data/upgrades';
import { WORDS } from '../data/words';
import { soundEngine } from '../engine/audio';
import { formatNumber } from '../engine/format';
import {
  getBuildingCost,
  getComboMultiplier,
  getEffectiveClickPower,
  getTotalPotentialPrestigeChips,
  getTotalPps,
} from '../engine/gameMath';
import { TypingSession } from '../engine/romaji';
import {
  ActiveBuff,
  EggCoinParticle,
  FloatingText,
  GameState,
  SessionSummary,
  ShellShard,
  SkyRainItem,
  WordCategory,
  WordItem,
} from '../types/game';

export const SESSION_EGGS_TARGET = 3;

const SAVE_KEY = 'type_clicker_save_v1';

export const IS_LOCALHOST =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

const INITIAL_STATE: GameState = {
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
  collectedCards: {},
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

const MANGA_SFX_WORDS = ['バキッ！', 'ドゴォ！', 'オラァ！', 'ズバァ！', 'ゴゴゴ！', 'ギョエ！', 'ブワッ！'];

export interface GoldenEventState {
  id: number;
  x: number;
  y: number;
  bonusWord: string;
  typedIndex: number;
  expiresAt: number;
}

function loadSavedState(): GameState {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<GameState>;
    const rarity = parsed.currentEggRarity ?? 'normal';
    const expectedTarget = (EGG_RARITIES[rarity] ?? EGG_RARITIES.normal).targetWords;
    const parsedTarget = parsed.sessionTarget;
    const normalizedSessionTarget =
      typeof parsedTarget === 'number' && parsedTarget >= 1 && parsedTarget <= 10
        ? parsedTarget
        : SESSION_EGGS_TARGET;
    return {
      ...INITIAL_STATE,
      ...parsed,
      eggTarget: expectedTarget,
      eggProgress: Math.min(parsed.eggProgress ?? 0, expectedTarget - 1),
      sessionTarget: normalizedSessionTarget,
      buildings: parsed.buildings ?? {},
      collectedGems: parsed.collectedGems ?? {},
      collectedCards: parsed.collectedCards ?? {},
      upgrades: Array.isArray(parsed.upgrades) ? parsed.upgrades : [],
      achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
    };
  } catch {
    return INITIAL_STATE;
  }
}

function pickRandomWord(_category: WordCategory, excludeId?: string): WordItem {
  const candidates = WORDS.length > 1 ? WORDS.filter((w) => w.id !== excludeId) : WORDS;
  return candidates[Math.floor(Math.random() * candidates.length)] ?? WORDS[0];
}

function getNextEggTarget(rarityId: EggRarityId): number {
  return (EGG_RARITIES[rarityId] ?? EGG_RARITIES.normal).targetWords;
}

export function useGameEngine() {
  const [state, setState] = useState<GameState>(() => loadSavedState());
  const [buffs, setBuffs] = useState<ActiveBuff[]>([]);
  const [floatingTexts, setFloatingTexts] = useState<FloatingText[]>([]);
  const [eggCoins, setEggCoins] = useState<EggCoinParticle[]>([]);
  const [shellShards, setShellShards] = useState<ShellShard[]>([]);
  const [skyRain, setSkyRain] = useState<SkyRainItem[]>([]);
  const [currentWord, setCurrentWord] = useState<WordItem>(() =>
    pickRandomWord(loadSavedState().selectedCategory)
  );
  const [typingRevision, setTypingRevision] = useState(0);
  const [missShake, setMissShake] = useState(false);
  const [cookiePulse, setCookiePulse] = useState(false);
  const [achievementToast, setAchievementToast] = useState<string | null>(null);
  const [goldenEvent, setGoldenEvent] = useState<GoldenEventState | null>(null);
  const [currentKps, setCurrentKps] = useState(0);
  const [haloOpacity, setHaloOpacity] = useState(0);
  const [justHatchedInfo, setJustHatchedInfo] = useState<{
    id: number;
    prizeType: 'coin' | 'gem' | 'key';
    gemColor?: string;
    bonusCoins: number;
    gotKey: boolean;
    rewardText: string;
  } | null>(null);
  const [sessionEggsDone, setSessionEggsDone] = useState(0);
  const [sessionSummary, setSessionSummary] = useState<SessionSummary | null>(null);
  const sessionEndingRef = useRef(false);

  const sessionTrackerRef = useRef({
    wordsDone: 0,
    startTime: null as number | null,
    keystrokes: 0,
    misses: 0,
    maxCombo: 0,
    coinsEarned: 0,
    gemsEarned: 0,
    keysEarned: 0,
    eggsHatched: 0,
    currentWordMisses: 0,
  });

  const sessionRef = useRef<TypingSession>(
    new TypingSession(currentWord.reading, currentWord.isEnglish)
  );
  const keyTimestampsRef = useRef<number[]>([]);
  const lastActiveTypeRef = useRef<number>(0);
  const floatIdRef = useRef(1);
  const senbeiIdRef = useRef(1);
  const stateRef = useRef(state);
  stateRef.current = state;

  const buffsRef = useRef(buffs);
  buffsRef.current = buffs;

  const goldenRef = useRef(goldenEvent);
  goldenRef.current = goldenEvent;

  const justHatchedRef = useRef(justHatchedInfo);
  justHatchedRef.current = justHatchedInfo;

  // Sync sound setting
  useEffect(() => {
    soundEngine.enabled = state.soundEnabled;
  }, [state.soundEnabled]);

  const totalPps = useMemo(() => getTotalPps(state, buffs), [state, buffs]);
  const clickPower = useMemo(
    () => getEffectiveClickPower(state, buffs, totalPps),
    [state, buffs, totalPps]
  );

  const addFloatingText = useCallback(
    (text: string, x: number, y: number, color = '#ffe066', isBig = false, subText?: string) => {
      if (stateRef.current.reducedFx && !isBig) return;
      const id = floatIdRef.current++;
      setFloatingTexts((prev) => [...prev.slice(-18), { id, text, subText, x, y, color, isBig }]);
      setTimeout(() => {
        setFloatingTexts((prev) => prev.filter((item) => item.id !== id));
      }, 900);
    },
    []
  );

  const spawnEggCoins = useCallback((count: number, maxVisual = 4) => {
    if (stateRef.current.reducedFx) return;
    const visualCount = Math.min(count, maxVisual);
    const created: EggCoinParticle[] = [];
    for (let i = 0; i < visualCount; i++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const startX = side * (10 + Math.random() * 38);
      const startY = -12 + Math.random() * 48;
      created.push({
        id: senbeiIdRef.current++,
        startX,
        startY,
        dx: side * (55 + Math.random() * (maxVisual > 6 ? 180 : 90)),
        peakY: -(35 + Math.random() * (maxVisual > 6 ? 95 : 40)),
        endY: 110 + Math.random() * 75,
        scale: (0.8 + Math.random() * 0.25) * (maxVisual > 6 ? 1.1 : 1),
        duration: 0.8 + Math.random() * 0.35,
      });
    }
    setEggCoins((prev) => [...prev.slice(-32), ...created]);
    const ids = new Set(created.map((c) => c.id));
    setTimeout(() => {
      setEggCoins((prev) => prev.filter((p) => !ids.has(p.id)));
    }, 1200);
  }, []);

  const spawnSkyRain = useCallback(
    (kind: 'coin' | 'gem', count = 1, color?: string, highlightColor?: string) => {
      if (stateRef.current.reducedFx && kind === 'coin') return;
      const created: SkyRainItem[] = [];
      for (let i = 0; i < count; i++) {
        created.push({
          id: senbeiIdRef.current++,
          kind,
          color,
          highlightColor,
          x: 6 + Math.random() * 64,
          duration: kind === 'gem' ? 4.4 : 3.4 + Math.random() * 1.4,
          scale: kind === 'gem' ? 1.1 : 0.8 + Math.random() * 0.35,
        });
      }
      setSkyRain((prev) => [...prev.slice(-34), ...created]);
      const ids = new Set(created.map((c) => c.id));
      setTimeout(() => {
        setSkyRain((prev) => prev.filter((item) => !ids.has(item.id)));
      }, 4900);
    },
    []
  );

  // Save helper
  const saveGame = useCallback(() => {
    try {
      const toSave: GameState = { ...stateRef.current, lastSavedAt: Date.now() };
      localStorage.setItem(SAVE_KEY, JSON.stringify(toSave));
    } catch {
      // ignore storage quota errors
    }
  }, []);

  // Main 100ms game loop (PPS production + buffs + KPS + achievements)
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();

      // Update KPS window (last 2 seconds)
      keyTimestampsRef.current = keyTimestampsRef.current.filter((t) => now - t <= 2000);
      const kps = keyTimestampsRef.current.length / 2;
      setCurrentKps(kps);

      // Fade out sacred halo & magic circle when idle (>2.2s without typing)
      if (lastActiveTypeRef.current === 0 || now - lastActiveTypeRef.current > 2200) {
        setHaloOpacity((prev) => (prev > 0 ? Math.max(0, prev - 0.035) : 0));
      }

      // Tick buffs
      setBuffs((prev) =>
        prev
          .map((b) => ({ ...b, remainingMs: b.remainingMs - 100 }))
          .filter((b) => b.remainingMs > 0)
      );

      // Tick Golden event expiration
      if (goldenRef.current && now > goldenRef.current.expiresAt) {
        setGoldenEvent(null);
      }

      // Add PPS and check achievements
      setState((prev) => {
        const pps = getTotalPps(prev, buffsRef.current);
        const gained = pps * 0.1;
        const nextMaxKps = Math.max(prev.maxKps, kps);

        const nextState: GameState = {
          ...prev,
          cookies: prev.cookies + gained,
          totalCookiesRun: prev.totalCookiesRun + gained,
          totalCookiesAllTime: prev.totalCookiesAllTime + gained,
          maxKps: nextMaxKps,
        };

        // Check achievements
        const newlyUnlocked: string[] = [];
        for (const ach of ACHIEVEMENTS) {
          if (!nextState.achievements.includes(ach.id) && ach.condition(nextState)) {
            newlyUnlocked.push(ach.id);
          }
        }
        if (newlyUnlocked.length > 0) {
          nextState.achievements = [...nextState.achievements, ...newlyUnlocked];
          const firstAch = ACHIEVEMENTS.find((a) => a.id === newlyUnlocked[0]);
          if (firstAch) {
            soundEngine.playAchievement();
            setAchievementToast(`${firstAch.icon} 実績解除: ${firstAch.name}`);
            setTimeout(() => setAchievementToast(null), 3500);
          }
        }

        return nextState;
      });
    }, 100);

    return () => clearInterval(interval);
  }, []);

  // Auto-save every 10 seconds and on unload
  useEffect(() => {
    const saveTimer = setInterval(saveGame, 10000);
    window.addEventListener('beforeunload', saveGame);
    return () => {
      clearInterval(saveTimer);
      window.removeEventListener('beforeunload', saveGame);
      saveGame();
    };
  }, [saveGame]);

  // Golden Babaa now spawns from hatched eggs instead of unconditionally on a timer

  const triggerGoldenEffect = useCallback(() => {
    setGoldenEvent(null);
    soundEngine.playGolden();

    const roll = Math.random();
    const pps = getTotalPps(stateRef.current, buffsRef.current);

    if (roll < 0.42) {
      // Frenzy: 7x PPS for 30s
      const newBuff: ActiveBuff = {
        id: `frenzy_${Date.now()}`,
        name: 'ババア狂乱 (FRENZY)',
        description: '30秒間 全生産量 ×7！',
        type: 'pps_mult',
        multiplier: 7,
        remainingMs: 30000,
        totalMs: 30000,
      };
      setBuffs((prev) => [...prev, newBuff]);
      addFloatingText('🌟 FRENZY ×7!!', 50, 35, '#ffd700', true, '30秒間 全生産量7倍！');
    } else if (roll < 0.78) {
      // Type Frenzy: 77x click power for 15s!
      const newBuff: ActiveBuff = {
        id: `type_frenzy_${Date.now()}`,
        name: '神速タイプフィーバー',
        description: '15秒間 1打鍵 ×77！',
        type: 'click_mult',
        multiplier: 77,
        remainingMs: 15000,
        totalMs: 15000,
      };
      setBuffs((prev) => [...prev, newBuff]);
      addFloatingText('⚡ TYPE FEVER ×77!!', 50, 35, '#ff4d6d', true, '15秒間 打鍵力77倍！');
    } else {
      // Lucky: instant cookies
      const instant = Math.max(500, pps * 120, stateRef.current.cookies * 0.15);
      setState((prev) => ({
        ...prev,
        cookies: prev.cookies + instant,
        totalCookiesRun: prev.totalCookiesRun + instant,
        totalCookiesAllTime: prev.totalCookiesAllTime + instant,
        goldenClicked: prev.goldenClicked + 1,
      }));
      addFloatingText(`💰 +${formatNumber(instant)}!!`, 50, 35, '#70e000', true, '黄金ババアのお年玉！');
      return;
    }

    setState((prev) => ({
      ...prev,
      goldenClicked: prev.goldenClicked + 1,
    }));
  }, [addFloatingText]);

  const spawnShellShards = useCallback(() => {
    if (stateRef.current.reducedFx) return;
    const created: ShellShard[] = [];
    const total = 48;
    for (let i = 0; i < total; i++) {
      const angle = Math.random() * Math.PI * 2;
      const startRadius = Math.random() * 52;
      const startX = Math.cos(angle) * startRadius * 0.75;
      const startY = Math.sin(angle) * startRadius;

      const isTiny = i >= 22;
      const isMedium = i >= 8 && i < 22;
      const size = isTiny
        ? 6 + Math.random() * 10
        : isMedium
          ? 14 + Math.random() * 12
          : 24 + Math.random() * 14;

      const spreadX = Math.cos(angle) * (90 + Math.random() * 210);
      const peakY = Math.sin(angle) * (50 + Math.random() * 110) - (isTiny ? 70 : 45);
      const endY = peakY + 180 + Math.random() * 140;

      created.push({
        id: senbeiIdRef.current++,
        startX,
        startY,
        dx: spreadX,
        peakY,
        endY,
        rot: (Math.random() - 0.5) * 900,
        size,
        shapeIdx: i % 4,
        duration: 0.75 + Math.random() * 0.55,
      });
    }
    setShellShards(created);
    setTimeout(() => {
      setShellShards([]);
    }, 1350);
  }, []);

  const triggerEggHatch = useCallback(
    (newHatchedCount: number, pps: number, rarityId: EggRarityId) => {
      soundEngine.playGolden();
      const rarity = EGG_RARITIES[rarityId] ?? EGG_RARITIES.normal;
      const gotKey = Math.random() < rarity.keyChance;
      // When not a key, rare eggs have high chance of spawning a dazzling 3D Gem (much stronger than coins!)
      const gemHatchChance = Math.min(0.85, 0.2 * rarity.gemRateMultiplier);
      const hatchedGem = !gotKey && Math.random() < gemHatchChance ? rollRandomGem() : null;

      const prizeType: 'coin' | 'gem' | 'key' = gotKey
        ? 'key'
        : hatchedGem
          ? 'gem'
          : 'coin';

      const baseCoins = (60 + newHatchedCount * 35) * rarity.coinMultiplier;
      const bonusCoins = prizeType === 'gem' && hatchedGem ? baseCoins + hatchedGem.coinValue : baseCoins;
      const bonusCookies =
        Math.max(500, pps * (prizeType === 'gem' ? 60 : 25)) * rarity.coinMultiplier;
      const nextRarity = rollEggRarity();

      spawnShellShards();
      spawnEggCoins(prizeType === 'coin' ? 20 : 12, 20);
      spawnSkyRain('coin', 12);

      const rewardText =
        prizeType === 'key'
          ? `🗝️ 宝箱の鍵ゲット！ + 🪙 ${formatNumber(bonusCookies)}金貨！`
          : prizeType === 'gem' && hatchedGem
            ? `💎 3D宝石「${hatchedGem.name}」出現！ + 🪙 ${formatNumber(bonusCookies)}金貨！`
            : `👵 ババアコイン出現！文字を打つかクリックで発動！`;

      // When prize is 'coin' (not key and not gem), spawn Golden Babaa Coin floating around the egg!
      if (prizeType === 'coin') {
        const bonusWords = ['BABAA', 'FEVER', 'LUCKY', 'BAKURETSU', 'ONIGIRI', 'GOGOGO'];
        const bonusWord = bonusWords[Math.floor(Math.random() * bonusWords.length)];
        setGoldenEvent({
          id: Date.now(),
          x: 24 + Math.random() * 24,
          y: 34 + Math.random() * 18,
          bonusWord,
          typedIndex: 0,
          expiresAt: Date.now() + 14000,
        });
      }

      const hatchId = senbeiIdRef.current++;
      setJustHatchedInfo({
        id: hatchId,
        prizeType,
        gemColor: hatchedGem?.color,
        bonusCoins,
        gotKey,
        rewardText,
      });
      setTimeout(() => setJustHatchedInfo(null), prizeType === 'coin' ? 1600 : 2200);

      addFloatingText(
        prizeType === 'key'
          ? '🥚💥 大当たり！🗝️鍵出現！！'
          : prizeType === 'gem'
            ? '🥚💥 3D宝石が輝き出した！！'
            : '🥚💥 ババアコイン出現！！',
        45,
        24,
        prizeType === 'gem' ? hatchedGem?.color ?? '#38bdf8' : '#ffd43b',
        true,
        rewardText
      );

      // Gem gives a stronger 20s x5 buff; Coin/Key gives 12s x3 buff
      const hatchBuff: ActiveBuff = {
        id: `hatch_${Date.now()}`,
        name: prizeType === 'gem' ? `💎 ${hatchedGem?.name ?? '宝石'}の輝き` : `🥚 ${rarity.name}の祝福`,
        description: prizeType === 'gem' ? '20秒間 全生産量 ×5！' : '12秒間 全生産量 ×3！',
        type: 'pps_mult',
        multiplier: prizeType === 'gem' ? 5 : 3,
        remainingMs: prizeType === 'gem' ? 20000 : 12000,
        totalMs: prizeType === 'gem' ? 20000 : 12000,
      };
      setBuffs((prev) => [...prev, hatchBuff]);

      return { bonusCoins, bonusCookies, gotKey, hatchedGem, nextRarity };
    },
    [addFloatingText, spawnEggCoins, spawnShellShards, spawnSkyRain]
  );

  const openTreasureChest = useCallback((): CardDef | null => {
    if ((stateRef.current.keyCount || 0) <= 0) return null;
    soundEngine.playGolden();
    const card = rollRandomCard();
    spawnSkyRain('coin', 10);

    setState((prev) => {
      if ((prev.keyCount || 0) <= 0) return prev;
      return {
        ...prev,
        keyCount: prev.keyCount - 1,
        collectedCards: {
          ...(prev.collectedCards || {}),
          [card.id]: ((prev.collectedCards || {})[card.id] || 0) + 1,
        },
      };
    });

    return card;
  }, [spawnSkyRain]);

  const finishSession = useCallback(() => {
    const tr = sessionTrackerRef.current;
    const now = Date.now();
    const durationSec = tr.startTime ? Math.max(0.5, (now - tr.startTime) / 1000) : 1;
    const kps = tr.keystrokes / durationSec;
    const totalAttempts = tr.keystrokes + tr.misses;
    const accuracy = totalAttempts > 0 ? (tr.keystrokes / totalAttempts) * 100 : 100;
    const isNewBestKps = kps > (stateRef.current.bestSessionKps || 0);

    setState((prev) => ({
      ...prev,
      bestSessionKps: Math.max(prev.bestSessionKps || 0, kps),
      sessionsCompleted: (prev.sessionsCompleted || 0) + 1,
    }));

    setSessionSummary({
      wordsCompleted: tr.wordsDone,
      durationSec,
      kps,
      accuracy,
      keystrokes: tr.keystrokes,
      misses: tr.misses,
      maxCombo: tr.maxCombo,
      coinsEarned: tr.coinsEarned,
      gemsEarned: tr.gemsEarned,
      keysEarned: tr.keysEarned,
      eggsHatched: tr.eggsHatched,
      isNewBestKps,
    });
  }, []);

  const setSessionTargetCount = useCallback((count: number) => {
    const safeCount = Math.max(1, Math.min(20, count));
    setState((prev) => ({ ...prev, sessionTarget: safeCount }));
  }, []);

  const startNextSession = useCallback(() => {
    sessionEndingRef.current = false;
    sessionTrackerRef.current = {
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
    setSessionEggsDone(0);
    setSessionSummary(null);
  }, []);

  const handleManualCookieClick = useCallback(
    (clientX?: number, clientY?: number) => {
      // Egg clicking is a localhost-only debug substitute for typing (5 clicks = guaranteed hatch)
      if (!IS_LOCALHOST || justHatchedRef.current || sessionEndingRef.current) return;

      const pps = getTotalPps(stateRef.current, buffsRef.current);
      const power = getEffectiveClickPower(stateRef.current, buffsRef.current, pps);
      const evoLevel = getSenbeiEvolution(stateRef.current.totalCookiesRun).current.level;
      const coinsEarned = 1 + (evoLevel - 1);

      soundEngine.playType(stateRef.current.currentCombo);

      lastActiveTypeRef.current = Date.now();
      setHaloOpacity((prev) => Math.min(1, Math.max(0.55, prev + 0.15)));

      setCookiePulse(true);
      setTimeout(() => setCookiePulse(false), 90);
      spawnEggCoins(coinsEarned);

      const isBonusActive =
        buffsRef.current.length > 0 ||
        getComboMultiplier(stateRef.current.currentCombo, stateRef.current) >= 5;
      if (isBonusActive) {
        spawnSkyRain('coin', 2);
      }

      const curTarget = stateRef.current.eggTarget || 5;
      const debugDamage = Math.max(1, Math.ceil(curTarget / 5));
      const curProgress = (stateRef.current.eggProgress || 0) + debugDamage;
      let hatchReward: {
        bonusCoins: number;
        bonusCookies: number;
        gotKey: boolean;
        hatchedGem: { id: string } | null;
        nextRarity: EggRarityId;
      } | null = null;
      if (curProgress >= curTarget) {
        hatchReward = triggerEggHatch(
          (stateRef.current.eggsHatched || 0) + 1,
          pps,
          stateRef.current.currentEggRarity || 'normal'
        );
      }

      const now = Date.now();
      keyTimestampsRef.current.push(now);

      const tr = sessionTrackerRef.current;
      if (tr.startTime === null) tr.startTime = now;
      tr.keystrokes += 5;
      tr.wordsDone += 1;
      const nextCombo = stateRef.current.currentCombo + 1;
      tr.maxCombo = Math.max(tr.maxCombo, nextCombo);
      tr.coinsEarned += power + (hatchReward?.bonusCookies ?? 0) + (hatchReward?.bonusCoins ?? 0);
      if (hatchReward) {
        tr.eggsHatched += 1;
        if (hatchReward.gotKey) tr.keysEarned += 1;
        if (hatchReward.hatchedGem) tr.gemsEarned += 1;
        setSessionEggsDone(tr.eggsHatched);
      }

      setState((prev) => {
        const target = prev.eggTarget || 5;
        const dmg = Math.max(1, Math.ceil(target / 5));
        const nextProgress = (prev.eggProgress || 0) + dmg;
        const hatched = nextProgress >= target;
        const nextHatched = (prev.eggsHatched || 0) + (hatched ? 1 : 0);
        const nextGems = { ...(prev.collectedGems || {}) };
        if (hatchReward?.hatchedGem) {
          nextGems[hatchReward.hatchedGem.id] = (nextGems[hatchReward.hatchedGem.id] || 0) + 1;
        }
        const nextRarity = hatchReward ? hatchReward.nextRarity : prev.currentEggRarity || 'normal';

        return {
          ...prev,
          cookies: prev.cookies + power + (hatchReward?.bonusCookies ?? 0),
          totalCookiesRun: prev.totalCookiesRun + power + (hatchReward?.bonusCookies ?? 0),
          totalCookiesAllTime: prev.totalCookiesAllTime + power + (hatchReward?.bonusCookies ?? 0),
          coinCount: (prev.coinCount || 0) + coinsEarned + (hatchReward?.bonusCoins ?? 0),
          keyCount: (prev.keyCount || 0) + (hatchReward?.gotKey ? 1 : 0),
          collectedGems: nextGems,
          currentEggRarity: nextRarity,
          eggProgress: hatched ? 0 : nextProgress,
          eggTarget: hatched ? getNextEggTarget(nextRarity) : target,
          eggsHatched: nextHatched,
          totalKeystrokes: prev.totalKeystrokes + 5,
          totalWordsCompleted: prev.totalWordsCompleted + 1,
          currentCombo: nextCombo,
          maxCombo: Math.max(prev.maxCombo, nextCombo),
        };
      });

      const x = clientX ? Math.min(85, Math.max(15, (clientX / window.innerWidth) * 100)) : 38;
      const y = clientY ? Math.min(80, Math.max(20, (clientY / window.innerHeight) * 100)) : 45;
      addFloatingText(`+${formatNumber(power)}`, x, y, '#ffe066');

      if (
        !sessionEndingRef.current &&
        tr.eggsHatched >= (stateRef.current.sessionTarget || SESSION_EGGS_TARGET)
      ) {
        sessionEndingRef.current = true;
        setTimeout(() => {
          finishSession();
        }, 1450);
      }
    },
    [addFloatingText, finishSession, spawnEggCoins, spawnSkyRain, triggerEggHatch]
  );

  const handleKeyInput = useCallback(
    (key: string) => {
      if (justHatchedRef.current || sessionEndingRef.current) return;
      // RPG-style dual matching: if key matches Golden Babaa's next letter,
      // advance Golden Babaa without penalizing the main word!
      if (goldenRef.current) {
        const expected = goldenRef.current.bonusWord[goldenRef.current.typedIndex];
        const mainExpected = sessionRef.current.nextExpectedChars;
        const matchesGolden = Boolean(expected && key.toUpperCase() === expected);
        const matchesMain = mainExpected.includes(key.toLowerCase());

        // Prefer Golden Babaa if already typing it, or if main word doesn't expect this key
        if (matchesGolden && (goldenRef.current.typedIndex > 0 || !matchesMain)) {
          const nextIdx = goldenRef.current.typedIndex + 1;
          lastActiveTypeRef.current = Date.now();
          setHaloOpacity((prev) => Math.min(1, Math.max(0.55, prev + 0.1)));
          if (nextIdx >= goldenRef.current.bonusWord.length) {
            triggerGoldenEffect();
          } else {
            soundEngine.playType(stateRef.current.currentCombo + nextIdx);
            setGoldenEvent((prev) => (prev ? { ...prev, typedIndex: nextIdx } : null));
          }
          return;
        }
      }

      const result = sessionRef.current.inputChar(key);
      setTypingRevision((r) => r + 1);

      if (result === 'hit' || result === 'complete') {
        const now = Date.now();
        keyTimestampsRef.current.push(now);
        lastActiveTypeRef.current = now;
        const nextCombo = stateRef.current.currentCombo + 1;
        setHaloOpacity(Math.min(1, 0.52 + nextCombo * 0.015));

        const tr = sessionTrackerRef.current;
        if (tr.startTime === null) tr.startTime = now;
        tr.keystrokes += 1;
        tr.maxCombo = Math.max(tr.maxCombo, nextCombo);
        const pps = getTotalPps(stateRef.current, buffsRef.current);
        const basePower = getEffectiveClickPower(
          { ...stateRef.current, currentCombo: nextCombo },
          buffsRef.current,
          pps
        );

        const wordBonus = result === 'complete' ? basePower * 5 : 0;
        const totalGained = basePower + wordBonus;

        // Coins scale with combo & egg rarity
        const rarity = EGG_RARITIES[stateRef.current.currentEggRarity || 'normal'] ?? EGG_RARITIES.normal;
        const evoLevel = getSenbeiEvolution(stateRef.current.totalCookiesRun).current.level;
        const baseCoins = (1 + Math.floor(nextCombo / 15) + (evoLevel - 1)) * rarity.coinMultiplier;
        const coinsEarned = result === 'complete' ? baseCoins * 2 : baseCoins;

        // Gem drop rate boosted by rare eggs!
        const baseGemChance = result === 'complete' ? 0.1 : 0.004;
        const gemChance = Math.min(0.6, baseGemChance * rarity.gemRateMultiplier);
        const droppedGem = Math.random() < gemChance ? rollRandomGem() : null;
        const gemCoins = droppedGem ? droppedGem.coinValue : 0;

        if (result === 'complete') {
          soundEngine.playWordComplete(nextCombo >= 50);
        } else {
          soundEngine.playType(nextCombo);
        }

        if (droppedGem) {
          soundEngine.playAchievement();
          spawnSkyRain('gem', 1, droppedGem.color, droppedGem.highlightColor);
          setAchievementToast(
            `💎 宝石「${droppedGem.name}」(+🪙${formatNumber(gemCoins)})`
          );
          setTimeout(() => setAchievementToast(null), 2400);
        }

        setCookiePulse(true);
        setTimeout(() => setCookiePulse(false), 80);
        spawnEggCoins(coinsEarned);

        // When bonus (buff or fever) is active, coins also rain from the background sky!
        const isBonusActive =
          buffsRef.current.length > 0 ||
          getComboMultiplier(nextCombo, stateRef.current) >= 5;
        if (isBonusActive) {
          spawnSkyRain('coin', result === 'complete' ? 4 : 2);
        }

        // Egg cracks ONLY on word completion (1 damage, or 2 damage for no-miss critical!)
        const isWordComplete = result === 'complete';
        const eggDamage = isWordComplete ? (sessionTrackerRef.current.currentWordMisses === 0 ? 2 : 1) : 0;
        const nextEggProg = (stateRef.current.eggProgress || 0) + eggDamage;
        const curEggTarget = stateRef.current.eggTarget || 5;
        let hatchReward: {
          bonusCoins: number;
          bonusCookies: number;
          gotKey: boolean;
          hatchedGem: { id: string } | null;
          nextRarity: EggRarityId;
        } | null = null;
        if (eggDamage > 0 && nextEggProg >= curEggTarget) {
          hatchReward = triggerEggHatch(
            (stateRef.current.eggsHatched || 0) + 1,
            pps,
            stateRef.current.currentEggRarity || 'normal'
          );
        }

        tr.coinsEarned += totalGained + gemCoins + (hatchReward?.bonusCookies ?? 0) + (hatchReward?.bonusCoins ?? 0);
        if (droppedGem) tr.gemsEarned += 1;
        if (hatchReward) {
          tr.eggsHatched += 1;
          if (hatchReward.gotKey) tr.keysEarned += 1;
          if (hatchReward.hatchedGem) tr.gemsEarned += 1;
          setSessionEggsDone(tr.eggsHatched);
        }

        setState((prev) => {
          const nextGems = { ...(prev.collectedGems || {}) };
          if (droppedGem) {
            nextGems[droppedGem.id] = (nextGems[droppedGem.id] || 0) + 1;
          }
          if (hatchReward?.hatchedGem) {
            nextGems[hatchReward.hatchedGem.id] = (nextGems[hatchReward.hatchedGem.id] || 0) + 1;
          }

          const prog = (prev.eggProgress || 0) + eggDamage;
          const target = prev.eggTarget || 5;
          const hatched = eggDamage > 0 && prog >= target;
          const nextHatched = (prev.eggsHatched || 0) + (hatched ? 1 : 0);
          const nextRarity = hatchReward ? hatchReward.nextRarity : prev.currentEggRarity || 'normal';

          return {
            ...prev,
            cookies: prev.cookies + totalGained + gemCoins + (hatchReward?.bonusCookies ?? 0) + (hatchReward?.bonusCoins ?? 0),
            totalCookiesRun: prev.totalCookiesRun + totalGained + gemCoins + (hatchReward?.bonusCookies ?? 0) + (hatchReward?.bonusCoins ?? 0),
            totalCookiesAllTime: prev.totalCookiesAllTime + totalGained + gemCoins + (hatchReward?.bonusCookies ?? 0) + (hatchReward?.bonusCoins ?? 0),
            coinCount: (prev.coinCount || 0) + coinsEarned + gemCoins + (hatchReward?.bonusCoins ?? 0),
            keyCount: (prev.keyCount || 0) + (hatchReward?.gotKey ? 1 : 0),
            currentEggRarity: nextRarity,
            eggProgress: hatched ? 0 : prog,
            eggTarget: hatched ? getNextEggTarget(nextRarity) : target,
            eggsHatched: nextHatched,
            collectedGems: nextGems,
            totalKeystrokes: prev.totalKeystrokes + 1,
            totalWordsCompleted: prev.totalWordsCompleted + (isWordComplete ? 1 : 0),
            currentCombo: nextCombo,
            maxCombo: Math.max(prev.maxCombo, nextCombo),
          };
        });

        // Floating manga SFX & score
        const rx = 25 + Math.random() * 35;
        const ry = 25 + Math.random() * 25;
        if (isWordComplete) {
          const sfx = MANGA_SFX_WORDS[Math.floor(Math.random() * MANGA_SFX_WORDS.length)];
          addFloatingText(
            `${sfx} +${formatNumber(totalGained)}`,
            45,
            28,
            nextCombo >= 50 ? '#ff4d6d' : '#70e000',
            true
          );

          tr.currentWordMisses = 0;
          tr.wordsDone += 1;

          // Instant 0ms next word transition
          const nextWord = pickRandomWord(stateRef.current.selectedCategory, currentWord.id);
          sessionRef.current = new TypingSession(nextWord.reading, nextWord.isEnglish);
          setCurrentWord(nextWord);

          if (
            !sessionEndingRef.current &&
            tr.eggsHatched >= (stateRef.current.sessionTarget || SESSION_EGGS_TARGET)
          ) {
            sessionEndingRef.current = true;
            setTimeout(() => {
              finishSession();
            }, 1450);
          }
        } else {
          addFloatingText(`+${formatNumber(totalGained)}`, rx, ry, '#ffe066');
        }
      } else {
        // Miss
        sessionTrackerRef.current.misses += 1;
        sessionTrackerRef.current.currentWordMisses += 1;
        soundEngine.playMiss();
        setMissShake(true);
        setTimeout(() => setMissShake(false), 180);
        setState((prev) => ({
          ...prev,
          totalMisses: prev.totalMisses + 1,
          currentCombo: 0,
        }));
      }
    },
    [addFloatingText, currentWord.id, finishSession, spawnEggCoins, spawnSkyRain, triggerEggHatch, triggerGoldenEffect]
  );

  const buyBuilding = useCallback((buildingId: string, amount: number) => {
    const def = BUILDINGS.find((b) => b.id === buildingId);
    if (!def) return;

    setState((prev) => {
      const owned = prev.buildings[buildingId] || 0;
      const cost = getBuildingCost(def.baseCost, owned, amount);
      if (prev.cookies < cost) return prev;

      soundEngine.playBuy();
      return {
        ...prev,
        cookies: prev.cookies - cost,
        buildings: {
          ...prev.buildings,
          [buildingId]: owned + amount,
        },
      };
    });
  }, []);

  const buyUpgrade = useCallback((upgradeId: string) => {
    const def = UPGRADES.find((u) => u.id === upgradeId);
    if (!def) return;

    setState((prev) => {
      if (prev.upgrades.includes(upgradeId) || prev.cookies < def.cost) return prev;
      soundEngine.playBuy();
      return {
        ...prev,
        cookies: prev.cookies - def.cost,
        upgrades: [...prev.upgrades, upgradeId],
      };
    });
  }, []);

  const changeCategory = useCallback((category: WordCategory) => {
    const nextWord = pickRandomWord(category);
    sessionRef.current = new TypingSession(nextWord.reading, nextWord.isEnglish);
    setCurrentWord(nextWord);
    setTypingRevision((r) => r + 1);
    setState((prev) => ({ ...prev, selectedCategory: category }));
  }, []);

  const skipWord = useCallback(() => {
    const nextWord = pickRandomWord(stateRef.current.selectedCategory, currentWord.id);
    sessionRef.current = new TypingSession(nextWord.reading, nextWord.isEnglish);
    setCurrentWord(nextWord);
    setTypingRevision((r) => r + 1);
  }, [currentWord.id]);

  const ascend = useCallback(() => {
    const totalPotential = getTotalPotentialPrestigeChips(stateRef.current.totalCookiesAllTime);
    const pending = Math.max(0, totalPotential - stateRef.current.prestigeChips);
    if (pending <= 0) return;

    soundEngine.playGolden();
    setBuffs([]);
    setState((prev) => ({
      ...INITIAL_STATE,
      totalCookiesAllTime: prev.totalCookiesAllTime,
      coinCount: prev.coinCount,
      keyCount: prev.keyCount,
      collectedGems: prev.collectedGems,
      collectedCards: prev.collectedCards,
      totalKeystrokes: prev.totalKeystrokes,
      totalMisses: prev.totalMisses,
      totalWordsCompleted: prev.totalWordsCompleted,
      maxCombo: prev.maxCombo,
      maxKps: prev.maxKps,
      achievements: prev.achievements,
      prestigeChips: prev.prestigeChips + pending,
      prestigeCount: prev.prestigeCount + 1,
      goldenClicked: prev.goldenClicked,
      soundEnabled: prev.soundEnabled,
      reducedFx: prev.reducedFx,
      selectedCategory: prev.selectedCategory,
      lastSavedAt: Date.now(),
    }));
  }, []);

  const toggleSound = useCallback(() => {
    setState((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
  }, []);

  const toggleReducedFx = useCallback(() => {
    setState((prev) => ({ ...prev, reducedFx: !prev.reducedFx }));
  }, []);

  const exportSave = useCallback(() => {
    return btoa(unescape(encodeURIComponent(JSON.stringify(stateRef.current))));
  }, []);

  const importSave = useCallback((encoded: string): boolean => {
    try {
      const json = decodeURIComponent(escape(atob(encoded.trim())));
      const parsed = JSON.parse(json) as Partial<GameState>;
      if (typeof parsed.cookies !== 'number') return false;
      const merged: GameState = {
        ...INITIAL_STATE,
        ...parsed,
        buildings: parsed.buildings ?? {},
        upgrades: Array.isArray(parsed.upgrades) ? parsed.upgrades : [],
        achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
      };
      setState(merged);
      localStorage.setItem(SAVE_KEY, JSON.stringify(merged));
      return true;
    } catch {
      return false;
    }
  }, []);

  const hardReset = useCallback(() => {
    localStorage.removeItem(SAVE_KEY);
    setBuffs([]);
    setState({ ...INITIAL_STATE, lastSavedAt: Date.now() });
  }, []);

  return {
    state,
    buffs,
    floatingTexts,
    eggCoins,
    shellShards,
    skyRain,
    currentWord,
    typingSession: sessionRef.current,
    typingRevision,
    missShake,
    cookiePulse,
    achievementToast,
    goldenEvent,
    currentKps,
    haloOpacity,
    justHatchedInfo,
    sessionEggsDone,
    sessionSummary,
    startNextSession,
    setSessionTargetCount,
    totalPps,
    clickPower,
    handleKeyInput,
    handleManualCookieClick,
    openTreasureChest,
    triggerGoldenEffect,
    buyBuilding,
    buyUpgrade,
    changeCategory,
    skipWord,
    ascend,
    toggleSound,
    toggleReducedFx,
    exportSave,
    importSave,
    hardReset,
  };
}
