import { useEffect, useRef, useState } from 'react';
import { Award, BarChart3, RotateCcw, Settings, Volume2, VolumeX } from 'lucide-react';
import { FloatingEffects } from './components/FloatingEffects';
import { GoldenEvent } from './components/GoldenEvent';
import { HubScreen } from './components/HubScreen';
import { MainStage } from './components/MainStage';
import { ActiveModalType, Modals } from './components/Modals';
import { WebGpuCoinsCanvas } from './components/WebGpuCoinsCanvas';
import { getComboMultiplier } from './engine/gameMath';
import { useGameEngine } from './hooks/useGameEngine';

export function App() {
  const {
    state,
    buffs,
    floatingTexts,
    eggCoins,
    shellShards,
    skyRain,
    currentWord,
    typingSession,
    typingRevision,
    missShake,
    cookiePulse,
    achievementToast,
    goldenEvent,
    currentKps,
    haloOpacity,
    justHatchedInfo,
    hordeEggs,
    selectedEggId,
    playerHitFlash,
    minionPulseId,
    minionAttackFx,
    minionHealInfo,
    battleStats,
    selectHordeEgg,
    toggleEquipMinion,
    upgradeMinionCard,
    equipGearItem,
    salvageGearItem,
    sessionEggsDone,
    sessionSummary,
    isVictoryLinger,
    turnPhase,
    gamePhase,
    startBattle,
    returnToHub,
    setSessionTargetCount,
    totalPps,
    clickPower,
    handleKeyInput,
    handleManualCookieClick,
    openTreasureChest,
    triggerGoldenEffect,
    buyBuilding,
    buyUpgrade,
    skipWord,
    ascend,
    toggleSound,
    toggleReducedFx,
    exportSave,
    importSave,
    hardReset,
  } = useGameEngine();

  const [activeModal, setActiveModal] = useState<ActiveModalType>(null);
  const eggCenterRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (gamePhase !== 'battle' || activeModal || sessionSummary) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key.length === 1) {
        if (e.key === ' ') {
          e.preventDefault();
        }
        handleKeyInput(e.key);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gamePhase, activeModal, sessionSummary, handleKeyInput]);

  const isFever = getComboMultiplier(state.currentCombo, state) >= 5;

  return (
    <div className={`app-shell ${isFever ? 'fever-bg' : ''}`}>
      <header className="top-nav">
        <div className="top-nav-brand">
          <span className="brand-logo">🍘 爆速タイプクリッカー</span>
          <span className="brand-sub">〜伝説の煎餅とお助けババア〜</span>
        </div>
        <nav className="top-nav-actions" aria-label="ゲームメニュー">
          {gamePhase === 'hub' && (
            <>
              <button
                type="button"
                className={`nav-btn chest-nav-btn ${(state.keyCount || 0) > 0 ? 'has-keys' : ''}`}
                onClick={() => setActiveModal('chest')}
                title="鍵を使って宝箱を開ける"
              >
                🧰 宝箱 (🗝️ {state.keyCount || 0})
              </button>
              <button type="button" className="nav-btn" onClick={() => setActiveModal('gear')}>
                ⚔️ 装備 ({(state.equipmentInventory || []).length})
              </button>
              <button type="button" className="nav-btn" onClick={() => setActiveModal('cards')}>
                🃏 デッキ＆図鑑 ({(state.equippedMinions || []).length}/5)
              </button>
              <button type="button" className="nav-btn" onClick={() => setActiveModal('gems')}>
                💎 宝石図鑑
              </button>
              <button type="button" className="nav-btn" onClick={() => setActiveModal('achievements')}>
                <Award size={16} /> 実績 ({state.achievements.length})
              </button>
              <button type="button" className="nav-btn" onClick={() => setActiveModal('stats')}>
                <BarChart3 size={16} /> 統計
              </button>
              <button type="button" className="nav-btn prestige-btn" onClick={() => setActiveModal('prestige')}>
                <RotateCcw size={16} /> 転生
              </button>
              <button type="button" className="nav-btn" onClick={() => setActiveModal('settings')}>
                <Settings size={16} /> 設定
              </button>
            </>
          )}
          <button
            type="button"
            className="nav-btn"
            onClick={toggleSound}
            aria-label={state.soundEnabled ? '効果音をオフにする' : '効果音をオンにする'}
          >
            {state.soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>
        </nav>
      </header>

      {gamePhase === 'hub' ? (
        <HubScreen
          state={state}
          buffs={buffs}
          totalPps={totalPps}
          battleStats={battleStats}
          onStartBattle={startBattle}
          onOpenModal={setActiveModal}
          onBuyBuilding={buyBuilding}
          onBuyUpgrade={buyUpgrade}
        />
      ) : (
        <div className="game-layout-battle">
          <MainStage
            state={state}
            totalPps={totalPps}
            clickPower={clickPower}
            currentKps={currentKps}
            haloOpacity={haloOpacity}
            justHatchedInfo={justHatchedInfo}
            hordeEggs={hordeEggs}
            selectedEggId={selectedEggId}
            playerHitFlash={playerHitFlash}
            minionPulseId={minionPulseId}
            minionAttackFx={minionAttackFx}
            minionHealInfo={minionHealInfo}
            battleStats={battleStats}
            onSelectEgg={selectHordeEgg}
            sessionEggsDone={sessionEggsDone}
            isVictoryLinger={isVictoryLinger}
            turnPhase={turnPhase}
            buffs={buffs}
            shellShards={shellShards}
            eggCenterRef={eggCenterRef}
            cookiePulse={cookiePulse}
            currentWord={currentWord}
            typingSession={typingSession}
            typingRevision={typingRevision}
            missShake={missShake}
            onCookieClick={(e) => handleManualCookieClick(e.clientX, e.clientY)}
            onSkipWord={skipWord}
          />
        </div>
      )}

      <WebGpuCoinsCanvas
        eggCoins={eggCoins}
        skyRain={skyRain}
        hatchedPrize={
          justHatchedInfo
            ? {
                id: justHatchedInfo.id,
                prizeType: justHatchedInfo.prizeType,
                gemColor: justHatchedInfo.gemColor,
                originX: justHatchedInfo.originX,
                originY: justHatchedInfo.originY,
              }
            : null
        }
        eggCenterRef={eggCenterRef}
      />

      <GoldenEvent event={goldenEvent} onTrigger={triggerGoldenEffect} />

      <FloatingEffects
        items={floatingTexts}
        isFever={isFever}
        reducedFx={state.reducedFx}
        achievementToast={achievementToast}
      />

      <Modals
        activeModal={sessionSummary ? 'interval' : activeModal}
        onClose={() => {
          if (sessionSummary) {
            returnToHub();
          } else {
            setActiveModal(null);
          }
        }}
        state={state}
        sessionSummary={sessionSummary}
        onStartNextSession={returnToHub}
        onSetSessionTarget={setSessionTargetCount}
        onOpenChest={openTreasureChest}
        onToggleEquipMinion={toggleEquipMinion}
        onUpgradeMinionCard={upgradeMinionCard}
        onEquipGear={equipGearItem}
        onSalvageGear={salvageGearItem}
        onAscend={ascend}
        onToggleSound={toggleSound}
        onToggleReducedFx={toggleReducedFx}
        onExportSave={exportSave}
        onImportSave={importSave}
        onHardReset={hardReset}
      />
    </div>
  );
}

export default App;
