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
  getGoldenFrequencyMultiplier,
  getTotalPotentialPrestigeChips,
  getTotalPps,
} from '../engine/gameMath';
import { TypingSession } from '../engine/romaji';
import {
  ActiveBuff,
  EggCoinParticle,
  FloatingText,
  GameState,
  ShellShard,
  SkyRainItem,
  WordCategory,
  WordItem,
} from '../types/game';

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
  eggTarget: 30,
  eggsHatched: 0,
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
    return {
      ...INITIAL_STATE,
      ...parsed,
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

function pickRandomWord(category: WordCategory, excludeId?: string): WordItem {
  const pool = WORDS.filter((w) => w.category === category);
  const candidates = pool.length > 1 ? pool.filter((w) => w.id !== excludeId) : pool;
  return candidates[Math.floor(Math.random() * candidates.length)] ?? WORDS[0];
}

function getNextEggTarget(eggsHatchedAfter: number): number {
  const targets = [30, 80, 150, 300, 500, 1000];
  return targets[Math.min(eggsHatchedAfter, targets.length - 1)];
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
    bonusCoins: number;
    gotKey: boolean;
    rewardText: string;
  } | null>(null);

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

  // Golden Babaa Spawner
  useEffect(() => {
    const spawner = setInterval(() => {
      if (goldenRef.current) return;
      const freqMult = getGoldenFrequencyMultiplier(stateRef.current);
      // Roughly every ~35-55 seconds on average
      if (Math.random() < 0.08 * freqMult) {
        const bonusWords = ['BABAA', 'FEVER', 'LUCKY', 'BAKURETSU', 'ONIGIRI', 'GOGOGO'];
        const bonusWord = bonusWords[Math.floor(Math.random() * bonusWords.length)];
        setGoldenEvent({
          id: Date.now(),
          x: 18 + Math.random() * 64,
          y: 18 + Math.random() * 55,
          bonusWord,
          typedIndex: 0,
          expiresAt: Date.now() + 13000,
        });
      }
    }, 3000);

    return () => clearInterval(spawner);
  }, []);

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
      const bonusCoins = (60 + newHatchedCount * 35) * rarity.coinMultiplier;
      const bonusCookies = Math.max(500, pps * 25) * rarity.coinMultiplier;
      const gotKey = Math.random() < rarity.keyChance;
      const nextRarity = rollEggRarity();

      spawnShellShards();
      spawnEggCoins(22, 22);
      spawnSkyRain('coin', 14);

      const rewardText = gotKey
        ? `🪙 金貨 +${bonusCoins}枚 & 🗝️ 宝箱の鍵ゲット！！`
        : `🪙 金貨 +${bonusCoins}枚 & ${formatNumber(bonusCookies)}タイプ魂！`;

      if (gotKey) {
        setJustHatchedInfo({
          bonusCoins,
          gotKey: true,
          rewardText,
        });
        setTimeout(() => setJustHatchedInfo(null), 2200);
      }

      addFloatingText(
        gotKey ? '🥚💥 大当たり！🗝️鍵出現！！' : '🥚💥 金貨大爆発！！',
        45,
        24,
        '#ffd43b',
        true,
        rewardText
      );

      // Every hatched egg also grants a 12s Blessing!
      const hatchBuff: ActiveBuff = {
        id: `hatch_${Date.now()}`,
        name: `🥚 ${rarity.name}の祝福`,
        description: '12秒間 全生産量 ×3！',
        type: 'pps_mult',
        multiplier: 3,
        remainingMs: 12000,
        totalMs: 12000,
      };
      setBuffs((prev) => [...prev, hatchBuff]);

      return { bonusCoins, bonusCookies, gotKey, nextRarity };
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

  const handleManualCookieClick = useCallback(
    (clientX?: number, clientY?: number) => {
      // Egg clicking is a localhost-only debug substitute for typing (5 clicks = guaranteed hatch)
      if (!IS_LOCALHOST) return;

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

      const curTarget = stateRef.current.eggTarget || 30;
      const debugDamage = Math.max(1, Math.ceil(curTarget / 5));
      const curProgress = (stateRef.current.eggProgress || 0) + debugDamage;
      let hatchReward: {
        bonusCoins: number;
        bonusCookies: number;
        gotKey: boolean;
        nextRarity: EggRarityId;
      } | null = null;
      if (curProgress >= curTarget) {
        hatchReward = triggerEggHatch(
          (stateRef.current.eggsHatched || 0) + 1,
          pps,
          stateRef.current.currentEggRarity || 'normal'
        );
      }

      setState((prev) => {
        const target = prev.eggTarget || 30;
        const dmg = Math.max(1, Math.ceil(target / 5));
        const nextProgress = (prev.eggProgress || 0) + dmg;
        const hatched = nextProgress >= target;
        const nextHatched = (prev.eggsHatched || 0) + (hatched ? 1 : 0);

        return {
          ...prev,
          cookies: prev.cookies + power + (hatchReward?.bonusCookies ?? 0),
          totalCookiesRun: prev.totalCookiesRun + power + (hatchReward?.bonusCookies ?? 0),
          totalCookiesAllTime: prev.totalCookiesAllTime + power + (hatchReward?.bonusCookies ?? 0),
          coinCount: (prev.coinCount || 0) + coinsEarned + (hatchReward?.bonusCoins ?? 0),
          keyCount: (prev.keyCount || 0) + (hatchReward?.gotKey ? 1 : 0),
          currentEggRarity: hatchReward ? hatchReward.nextRarity : prev.currentEggRarity || 'normal',
          eggProgress: hatched ? 0 : nextProgress,
          eggTarget: hatched ? getNextEggTarget(nextHatched) : target,
          eggsHatched: nextHatched,
        };
      });

      const x = clientX ? Math.min(85, Math.max(15, (clientX / window.innerWidth) * 100)) : 38;
      const y = clientY ? Math.min(80, Math.max(20, (clientY / window.innerHeight) * 100)) : 45;
      addFloatingText(`+${formatNumber(power)}`, x, y, '#ffe066');
    },
    [addFloatingText, spawnEggCoins, spawnSkyRain, triggerEggHatch]
  );

  const handleKeyInput = useCallback(
    (key: string) => {
      // Check if user is typing the Golden Babaa bonus word!
      if (goldenRef.current) {
        const expected = goldenRef.current.bonusWord[goldenRef.current.typedIndex];
        if (expected && key.toUpperCase() === expected) {
          const nextIdx = goldenRef.current.typedIndex + 1;
          if (nextIdx >= goldenRef.current.bonusWord.length) {
            triggerGoldenEffect();
          } else {
            setGoldenEvent((prev) => (prev ? { ...prev, typedIndex: nextIdx } : null));
          }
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

        if (result === 'complete') {
          soundEngine.playWordComplete(nextCombo >= 50);
        } else {
          soundEngine.playType(nextCombo);
        }

        if (droppedGem) {
          soundEngine.playAchievement();
          spawnSkyRain('gem', 1, droppedGem.color, droppedGem.highlightColor);
          setAchievementToast(
            `💎 宝石GET!「${droppedGem.name}」[${droppedGem.rarity}]`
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

        const eggDamage = result === 'complete' ? 4 : 1;
        const nextEggProg = (stateRef.current.eggProgress || 0) + eggDamage;
        const curEggTarget = stateRef.current.eggTarget || 30;
        let hatchReward: {
          bonusCoins: number;
          bonusCookies: number;
          gotKey: boolean;
          nextRarity: EggRarityId;
        } | null = null;
        if (nextEggProg >= curEggTarget) {
          hatchReward = triggerEggHatch(
            (stateRef.current.eggsHatched || 0) + 1,
            pps,
            stateRef.current.currentEggRarity || 'normal'
          );
        }

        setState((prev) => {
          const nextGems = { ...(prev.collectedGems || {}) };
          if (droppedGem) {
            nextGems[droppedGem.id] = (nextGems[droppedGem.id] || 0) + 1;
          }

          const prog = (prev.eggProgress || 0) + eggDamage;
          const target = prev.eggTarget || 30;
          const hatched = prog >= target;
          const nextHatched = (prev.eggsHatched || 0) + (hatched ? 1 : 0);

          return {
            ...prev,
            cookies: prev.cookies + totalGained + (hatchReward?.bonusCookies ?? 0),
            totalCookiesRun: prev.totalCookiesRun + totalGained + (hatchReward?.bonusCookies ?? 0),
            totalCookiesAllTime: prev.totalCookiesAllTime + totalGained + (hatchReward?.bonusCookies ?? 0),
            coinCount: (prev.coinCount || 0) + coinsEarned + (hatchReward?.bonusCoins ?? 0),
            keyCount: (prev.keyCount || 0) + (hatchReward?.gotKey ? 1 : 0),
            currentEggRarity: hatchReward ? hatchReward.nextRarity : prev.currentEggRarity || 'normal',
            eggProgress: hatched ? 0 : prog,
            eggTarget: hatched ? getNextEggTarget(nextHatched) : target,
            eggsHatched: nextHatched,
            collectedGems: nextGems,
            totalKeystrokes: prev.totalKeystrokes + 1,
            totalWordsCompleted: prev.totalWordsCompleted + (result === 'complete' ? 1 : 0),
            currentCombo: nextCombo,
            maxCombo: Math.max(prev.maxCombo, nextCombo),
          };
        });

        // Floating manga SFX & score
        const rx = 25 + Math.random() * 35;
        const ry = 25 + Math.random() * 25;
        if (result === 'complete') {
          const sfx = MANGA_SFX_WORDS[Math.floor(Math.random() * MANGA_SFX_WORDS.length)];
          addFloatingText(
            `${sfx} +${formatNumber(totalGained)}`,
            45,
            28,
            nextCombo >= 50 ? '#ff4d6d' : '#70e000',
            true
          );

          // Instant 0ms next word transition
          const nextWord = pickRandomWord(stateRef.current.selectedCategory, currentWord.id);
          sessionRef.current = new TypingSession(nextWord.reading, nextWord.isEnglish);
          setCurrentWord(nextWord);
        } else {
          addFloatingText(`+${formatNumber(totalGained)}`, rx, ry, '#ffe066');
        }
      } else {
        // Miss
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
    [addFloatingText, currentWord.id, spawnEggCoins, spawnSkyRain, triggerEggHatch, triggerGoldenEffect]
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
