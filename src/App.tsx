import { useEffect, useRef, useState } from 'react';
import { Award, BarChart3, RotateCcw, Settings, Volume2, VolumeX } from 'lucide-react';
import { FloatingEffects } from './components/FloatingEffects';
import { GoldenEvent } from './components/GoldenEvent';
import { MainStage } from './components/MainStage';
import { ActiveModalType, Modals } from './components/Modals';
import { RightPanel } from './components/RightPanel';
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
      if (activeModal || sessionSummary) return;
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
  }, [activeModal, sessionSummary, handleKeyInput]);

  const isFever = getComboMultiplier(state.currentCombo, state) >= 5;

  return (
    <div className={`app-shell ${isFever ? 'fever-bg' : ''}`}>
      <header className="top-nav">
        <div className="top-nav-brand">
          <span className="brand-logo">🍘 爆速タイプクリッカー</span>
          <span className="brand-sub">〜伝説の煎餅とお助けババア〜</span>
        </div>
        <nav className="top-nav-actions" aria-label="ゲームメニュー">
          <button
            type="button"
            disabled={!sessionSummary}
            className={`nav-btn chest-nav-btn ${sessionSummary && (state.keyCount || 0) > 0 ? 'has-keys' : ''}`}
            onClick={() => setActiveModal('chest')}
            title={
              sessionSummary
                ? '宝箱を開ける'
                : '鍵は25問ごとのインターバル（休憩）中にだけ使えます！'
            }
          >
            🧰 宝箱 (🗝️ {state.keyCount || 0})
          </button>
          <button type="button" className="nav-btn" onClick={() => setActiveModal('cards')}>
            🃏 カード図鑑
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
          <button
            type="button"
            className="nav-btn"
            onClick={toggleSound}
            aria-label={state.soundEnabled ? '効果音をオフにする' : '効果音をオンにする'}
          >
            {state.soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>
          <button type="button" className="nav-btn" onClick={() => setActiveModal('settings')}>
            <Settings size={16} /> 設定
          </button>
        </nav>
      </header>

      <div className="game-layout-2col">
        <MainStage
          state={state}
          totalPps={totalPps}
          clickPower={clickPower}
          currentKps={currentKps}
          haloOpacity={haloOpacity}
          justHatchedInfo={justHatchedInfo}
          sessionEggsDone={sessionEggsDone}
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

        <RightPanel
          state={state}
          buffs={buffs}
          onBuyBuilding={buyBuilding}
          onBuyUpgrade={buyUpgrade}
        />
      </div>

      <WebGpuCoinsCanvas
        eggCoins={eggCoins}
        skyRain={skyRain}
        hatchedPrize={
          justHatchedInfo
            ? {
                id: justHatchedInfo.id,
                prizeType: justHatchedInfo.prizeType,
                gemColor: justHatchedInfo.gemColor,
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
            startNextSession();
          } else {
            setActiveModal(null);
          }
        }}
        state={state}
        sessionSummary={sessionSummary}
        onStartNextSession={startNextSession}
        onSetSessionTarget={setSessionTargetCount}
        onOpenChest={openTreasureChest}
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
