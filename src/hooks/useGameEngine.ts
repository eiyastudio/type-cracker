import { useMemo } from 'react';
import { GoldenEventState, IS_LOCALHOST, SESSION_EGGS_TARGET } from '../core/state';
import {
  dispatch,
  exportSaveSync,
  importSaveSync,
  openTreasureChestSync,
  upgradeMinionCardSync,
  useSomenSnapshot,
} from '../core/store';
import {
  getEffectiveClickPower,
  getPlayerBattleStats,
  getTotalPps,
} from '../engine/gameMath';
import { WordCategory } from '../types/game';

export { IS_LOCALHOST, SESSION_EGGS_TARGET };
export type { GoldenEventState };

export function useGameEngine() {
  const snap = useSomenSnapshot();
  const { game: state, battle, fx } = snap;

  const totalPps = useMemo(() => getTotalPps(state, battle.buffs), [state, battle.buffs]);
  const clickPower = useMemo(
    () => getEffectiveClickPower(state, battle.buffs, totalPps),
    [state, battle.buffs, totalPps]
  );
  const battleStats = useMemo(() => getPlayerBattleStats(state), [state]);
  const minionHealInfo = useMemo(
    () => ({ streak: battle.healStreak, cooldown: battle.healCooldown }),
    [battle.healStreak, battle.healCooldown]
  );

  return {
    state,
    buffs: battle.buffs,
    floatingTexts: fx.floatingTexts,
    eggCoins: fx.eggCoins,
    shellShards: fx.shellShards,
    skyRain: fx.skyRain,
    currentWord: battle.currentWord,
    typingSession: battle.typingSession,
    typingRevision: battle.typingRevision,
    missShake: fx.missShake,
    cookiePulse: fx.cookiePulse,
    achievementToast: fx.achievementToast,
    goldenEvent: battle.goldenEvent,
    currentKps: battle.currentKps,
    haloOpacity: battle.haloOpacity,
    justHatchedInfo: fx.justHatchedInfo,
    hordeEggs: battle.hordeEggs,
    selectedEggId: battle.selectedEggId,
    playerHitFlash: fx.playerHitFlash,
    minionPulseId: fx.minionPulseId,
    minionAttackFx: fx.minionAttackFx,
    minionHealInfo,
    battleStats,
    sessionEggsDone: battle.sessionEggsDone,
    sessionSummary: battle.sessionSummary,
    isVictoryLinger: battle.isVictoryLinger,
    turnPhase: battle.turnPhase,
    gamePhase: battle.gamePhase,
    startBattle: () => dispatch({ type: 'START_BATTLE', now: Date.now() }),
    returnToHub: () => dispatch({ type: 'RETURN_TO_HUB' }),
    startNextSession: () => dispatch({ type: 'START_BATTLE', now: Date.now() }),
    selectHordeEgg: (eggId: number) => dispatch({ type: 'SELECT_EGG', eggId }),
    toggleEquipMinion: (cardId: string) => dispatch({ type: 'TOGGLE_EQUIP_MINION', cardId }),
    upgradeMinionCard: upgradeMinionCardSync,
    equipGearItem: (itemId: string) => dispatch({ type: 'EQUIP_GEAR', itemId }),
    salvageGearItem: (itemId: string) => dispatch({ type: 'SALVAGE_GEAR', itemId }),
    setSessionTargetCount: (count: number) => dispatch({ type: 'SET_SESSION_TARGET', count }),
    totalPps,
    clickPower,
    handleKeyInput: (key: string) => dispatch({ type: 'KEY_INPUT', key, now: Date.now() }),
    handleManualCookieClick: (clientX?: number, clientY?: number) =>
      dispatch({ type: 'MANUAL_CLICK', clientX, clientY, now: Date.now() }),
    openTreasureChest: openTreasureChestSync,
    triggerGoldenEffect: () => dispatch({ type: 'TRIGGER_GOLDEN', now: Date.now() }),
    buyBuilding: (buildingId: string, amount: number) =>
      dispatch({ type: 'BUY_BUILDING', buildingId, amount }),
    buyUpgrade: (upgradeId: string) => dispatch({ type: 'BUY_UPGRADE', upgradeId }),
    changeCategory: (category: WordCategory) => dispatch({ type: 'CHANGE_CATEGORY', category }),
    skipWord: () => dispatch({ type: 'SKIP_WORD' }),
    ascend: () => dispatch({ type: 'ASCEND' }),
    toggleSound: () => dispatch({ type: 'TOGGLE_SOUND' }),
    toggleReducedFx: () => dispatch({ type: 'TOGGLE_REDUCED_FX' }),
    exportSave: exportSaveSync,
    importSave: importSaveSync,
    hardReset: () => dispatch({ type: 'HARD_RESET', now: Date.now() }),
  };
}
