import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ACHIEVEMENTS } from '../data/achievements';
import { BUILDINGS } from '../data/buildings';
import { getSenbeiEvolution } from '../data/evolution';
import { rollRareSenbei } from '../data/senbei';
import { UPGRADES } from '../data/upgrades';
import { WORDS } from '../data/words';
import { soundEngine } from '../engine/audio';
import { formatNumber } from '../engine/format';
import {
  getBuildingCost,
  getEffectiveClickPower,
  getGoldenFrequencyMultiplier,
  getTotalPotentialPrestigeChips,
  getTotalPps,
} from '../engine/gameMath';
import { TypingSession } from '../engine/romaji';
import {
  ActiveBuff,
  FloatingText,
  GameState,
  SenbeiParticle,
  WordCategory,
  WordItem,
} from '../types/game';

const SAVE_KEY = 'type_clicker_save_v1';

const INITIAL_STATE: GameState = {
  cookies: 0,
  totalCookiesRun: 0,
  totalCookiesAllTime: 0,
  senbeiCount: 0,
  rareSenbei: {},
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
      rareSenbei: parsed.rareSenbei ?? {},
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

export function useGameEngine() {
  const [state, setState] = useState<GameState>(() => loadSavedState());
  const [buffs, setBuffs] = useState<ActiveBuff[]>([]);
  const [floatingTexts, setFloatingTexts] = useState<FloatingText[]>([]);
  const [senbeiParticles, setSenbeiParticles] = useState<SenbeiParticle[]>([]);
  const [currentWord, setCurrentWord] = useState<WordItem>(() =>
    pickRandomWord(loadSavedState().selectedCategory)
  );
  const [typingRevision, setTypingRevision] = useState(0);
  const [missShake, setMissShake] = useState(false);
  const [cookiePulse, setCookiePulse] = useState(false);
  const [achievementToast, setAchievementToast] = useState<string | null>(null);
  const [goldenEvent, setGoldenEvent] = useState<GoldenEventState | null>(null);
  const [currentKps, setCurrentKps] = useState(0);

  const sessionRef = useRef<TypingSession>(
    new TypingSession(currentWord.reading, currentWord.isEnglish)
  );
  const keyTimestampsRef = useRef<number[]>([]);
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

  const spawnSenbeiParticles = useCallback((count: number, rareEmoji?: string) => {
    if (stateRef.current.reducedFx && !rareEmoji) return;
    const visualCount = Math.min(count, 8);
    const created: SenbeiParticle[] = [];
    for (let i = 0; i < visualCount; i++) {
      const angle = (Math.random() * Math.PI * 2);
      const dist = 95 + Math.random() * 130;
      const isRareThis = Boolean(rareEmoji && i === 0);
      created.push({
        id: senbeiIdRef.current++,
        emoji: isRareThis && rareEmoji ? rareEmoji : '🍘',
        dx: Math.cos(angle) * dist,
        dy: Math.sin(angle) * dist - 30,
        rot: (Math.random() - 0.5) * 540,
        isRare: isRareThis,
      });
    }
    setSenbeiParticles((prev) => [...prev.slice(-28), ...created]);
    const ids = new Set(created.map((c) => c.id));
    setTimeout(() => {
      setSenbeiParticles((prev) => prev.filter((p) => !ids.has(p.id)));
    }, 850);
  }, []);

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

  const handleManualCookieClick = useCallback(
    (clientX?: number, clientY?: number) => {
      const pps = getTotalPps(stateRef.current, buffsRef.current);
      const power = getEffectiveClickPower(stateRef.current, buffsRef.current, pps);
      const evoLevel = getSenbeiEvolution(stateRef.current.totalCookiesRun).current.level;
      const senbeiEarned = 1 + (evoLevel - 1);

      soundEngine.playType(stateRef.current.currentCombo);

      setCookiePulse(true);
      setTimeout(() => setCookiePulse(false), 90);
      spawnSenbeiParticles(senbeiEarned);

      setState((prev) => ({
        ...prev,
        cookies: prev.cookies + power,
        totalCookiesRun: prev.totalCookiesRun + power,
        totalCookiesAllTime: prev.totalCookiesAllTime + power,
        senbeiCount: (prev.senbeiCount || 0) + senbeiEarned,
      }));

      const x = clientX ? Math.min(85, Math.max(15, (clientX / window.innerWidth) * 100)) : 38;
      const y = clientY ? Math.min(80, Math.max(20, (clientY / window.innerHeight) * 100)) : 45;
      addFloatingText(`+${formatNumber(power)}`, x, y, '#ffe066');
    },
    [addFloatingText, spawnSenbeiParticles]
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
        keyTimestampsRef.current.push(Date.now());
        const nextCombo = stateRef.current.currentCombo + 1;
        const pps = getTotalPps(stateRef.current, buffsRef.current);
        const basePower = getEffectiveClickPower(
          { ...stateRef.current, currentCombo: nextCombo },
          buffsRef.current,
          pps
        );

        const wordBonus = result === 'complete' ? basePower * 5 : 0;
        const totalGained = basePower + wordBonus;

        // Senbei production scales with combo & babaa evolution stage
        const evoLevel = getSenbeiEvolution(stateRef.current.totalCookiesRun).current.level;
        const baseSenbei = 1 + Math.floor(nextCombo / 15) + (evoLevel - 1);
        const senbeiEarned = result === 'complete' ? baseSenbei * 2 : baseSenbei;

        // Rare Senbei drop roll (higher on word complete & combo)
        const rareChance = result === 'complete' ? 0.28 : Math.min(0.06, 0.025 + nextCombo * 0.0005);
        const droppedRare = Math.random() < rareChance ? rollRareSenbei() : null;

        if (result === 'complete') {
          soundEngine.playWordComplete(nextCombo >= 50);
        } else {
          soundEngine.playType(nextCombo);
        }

        if (droppedRare) {
          soundEngine.playAchievement();
          setAchievementToast(
            `🍘 レア煎餅GET! ${droppedRare.emoji} ${droppedRare.name} [${droppedRare.rarity}]`
          );
          setTimeout(() => setAchievementToast(null), 3200);
        }

        setCookiePulse(true);
        setTimeout(() => setCookiePulse(false), 80);
        spawnSenbeiParticles(senbeiEarned, droppedRare?.emoji);

        setState((prev) => {
          const nextRare = droppedRare
            ? {
                ...(prev.rareSenbei || {}),
                [droppedRare.id]: ((prev.rareSenbei || {})[droppedRare.id] || 0) + 1,
              }
            : prev.rareSenbei || {};

          return {
            ...prev,
            cookies: prev.cookies + totalGained,
            totalCookiesRun: prev.totalCookiesRun + totalGained,
            totalCookiesAllTime: prev.totalCookiesAllTime + totalGained,
            senbeiCount: (prev.senbeiCount || 0) + senbeiEarned,
            rareSenbei: nextRare,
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
    [addFloatingText, currentWord.id, spawnSenbeiParticles, triggerGoldenEffect]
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
      senbeiCount: prev.senbeiCount,
      rareSenbei: prev.rareSenbei,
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
    senbeiParticles,
    currentWord,
    typingSession: sessionRef.current,
    typingRevision,
    missShake,
    cookiePulse,
    achievementToast,
    goldenEvent,
    currentKps,
    totalPps,
    clickPower,
    handleKeyInput,
    handleManualCookieClick,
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
