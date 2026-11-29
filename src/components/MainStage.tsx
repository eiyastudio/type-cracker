import React, { useEffect, useState } from 'react';
import { SkipForward } from 'lucide-react';
import { getSenbeiEvolution } from '../data/evolution';
import { NEWS_TICKER } from '../data/news';
import { CATEGORY_LABELS } from '../data/words';
import { formatNumber, formatPps } from '../engine/format';
import { getComboMultiplier, getMaxComboCap } from '../engine/gameMath';
import { TypingSession } from '../engine/romaji';
import { ActiveBuff, GameState, SenbeiParticle, WordCategory, WordItem } from '../types/game';

interface MainStageProps {
  state: GameState;
  totalPps: number;
  clickPower: number;
  currentKps: number;
  buffs: ActiveBuff[];
  senbeiParticles: SenbeiParticle[];
  cookiePulse: boolean;
  currentWord: WordItem;
  typingSession: TypingSession;
  typingRevision: number;
  missShake: boolean;
  onCookieClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onChangeCategory: (cat: WordCategory) => void;
  onSkipWord: () => void;
}

export const MainStage: React.FC<MainStageProps> = ({
  state,
  totalPps,
  clickPower,
  currentKps,
  buffs,
  senbeiParticles,
  cookiePulse,
  currentWord,
  typingSession,
  typingRevision,
  missShake,
  onCookieClick,
  onChangeCategory,
  onSkipWord,
}) => {
  const [newsIndex, setNewsIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setNewsIndex((i) => (i + 1) % NEWS_TICKER.length);
    }, 8000);
    return () => clearInterval(timer);
  }, []);

  void typingRevision;
  const typed = typingSession.typedRomaji;
  const remaining = typingSession.remainingRomajiGuide;
  const expectedKeys = typingSession.nextExpectedChars;

  const comboMult = getComboMultiplier(state.currentCombo, state);
  const maxCap = getMaxComboCap(state);
  const isFever = comboMult >= 5;
  const comboProgress = Math.min(100, ((comboMult - 1) / Math.max(1, maxCap - 1)) * 100);

  const evolution = getSenbeiEvolution(state.totalCookiesRun);

  return (
    <main className="main-stage">
      {/* Top News Ticker */}
      <div className="news-ticker" aria-live="polite">
        <span className="news-tag">珍NEWS</span>
        <span className="news-text">{NEWS_TICKER[newsIndex]}</span>
        {state.prestigeChips > 0 && (
          <span className="prestige-pill">
            👑 キートップ ×{state.prestigeChips} (+{state.prestigeChips * 10}%)
          </span>
        )}
      </div>

      {/* Top HUD: Score & Combo */}
      <div className="hud-bar">
        <div className="score-card-compact">
          <div className="score-main">{formatNumber(state.cookies)} <span className="score-unit-inline">タイプ魂</span></div>
          <div className="score-sub-row">
            <span>毎秒: <strong>{formatPps(totalPps)}</strong></span>
            <span>1打鍵: <strong>{formatNumber(clickPower)}</strong></span>
            <span>速度: <strong>{currentKps.toFixed(1)}</strong> 打鍵/秒</span>
          </div>
        </div>

        <div className={`combo-card-compact ${isFever ? 'is-fever' : ''}`}>
          <div className="combo-top">
            <span className="combo-count">
              {state.currentCombo} <small>COMBO</small>
            </span>
            <span className="combo-mult">
              ×{comboMult.toFixed(1)} {isFever && '🔥FEVER!'}
            </span>
          </div>
          <div className="combo-bar-track">
            <div className="combo-bar-fill" style={{ width: `${comboProgress}%` }} />
          </div>
          <div className="kps-row">
            <span>最高コンボ: <strong>{state.maxCombo}</strong></span>
            <span>最高速度: <strong>{state.maxKps.toFixed(1)}</strong>/s</span>
          </div>
        </div>
      </div>

      {/* Active Buffs */}
      {buffs.length > 0 && (
        <div className="buffs-row">
          {buffs.map((b) => (
            <div key={b.id} className="buff-pill">
              <div className="buff-pill-head">
                <strong>{b.name}</strong>
                <span>{(b.remainingMs / 1000).toFixed(1)}s</span>
              </div>
              <div className="buff-pill-bar">
                <div
                  className="buff-pill-fill"
                  style={{ width: `${(b.remainingMs / b.totalMs) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Centerpiece: Evolving Babaa Medal */}
      <section className="medal-centerpiece" aria-label="進化するババアメダル">
        <div className="evolution-badge-row">
          <span className="evolution-level-badge">{evolution.current.title}</span>
          <span className="senbei-counter-badge">
            🍘 焼いた煎餅: <strong>{formatNumber(state.senbeiCount || 0)}</strong> 枚
          </span>
        </div>

        <div className="medal-arena">
          <div className="senbei-emitter" aria-hidden="true">
            {senbeiParticles.map((p) => (
              <span
                key={p.id}
                className={`senbei-particle ${p.isRare ? 'is-rare' : ''}`}
                style={
                  {
                    '--dx': `${p.dx}px`,
                    '--dy': `${p.dy}px`,
                    '--rot': `${p.rot}deg`,
                  } as React.CSSProperties
                }
              >
                {p.emoji}
              </span>
            ))}
          </div>

          <button
            type="button"
            className={`big-cookie-btn ${evolution.current.auraClass} ${cookiePulse ? 'is-pulsing' : ''} ${isFever ? 'is-fever' : ''}`}
            onClick={onCookieClick}
            aria-label={`${evolution.current.name}をクリック`}
          >
            <img
              src={evolution.current.image}
              alt={evolution.current.name}
              className="big-cookie-img"
              draggable={false}
            />
          </button>
        </div>

        <div className="evolution-progress-wrap">
          {evolution.next ? (
            <>
              <div className="evolution-next-label">
                次の進化「<strong>{evolution.next.name}</strong>」まで: あと{' '}
                {formatNumber(Math.max(0, evolution.next.minCookies - state.totalCookiesRun))}
              </div>
              <div className="evolution-bar-track">
                <div
                  className="evolution-bar-fill"
                  style={{ width: `${evolution.progressPercent}%` }}
                />
              </div>
            </>
          ) : (
            <div className="evolution-next-label is-max">
              ✨ 最終進化達成！全宇宙最強の神煎餅降臨！ ✨
            </div>
          )}
        </div>
      </section>

      {/* Bottom: Typing Problem Area */}
      <section className="typing-stage">
        <div className="category-tabs" role="tablist" aria-label="お題ジャンル">
          {(Object.keys(CATEGORY_LABELS) as WordCategory[]).map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={state.selectedCategory === cat}
              className={`category-tab ${state.selectedCategory === cat ? 'is-active' : ''}`}
              onClick={() => onChangeCategory(cat)}
              title={CATEGORY_LABELS[cat].desc}
            >
              {CATEGORY_LABELS[cat].name}
            </button>
          ))}
        </div>

        <div className={`word-box ${missShake ? 'is-shake' : ''}`}>
          <div className="word-meta">
            <span className="word-badge">
              {CATEGORY_LABELS[currentWord.category].name}
            </span>
            <button
              type="button"
              className="skip-btn"
              onClick={onSkipWord}
              title="別のお題にスキップ"
            >
              <SkipForward size={14} /> スキップ
            </button>
          </div>

          <div className="word-display">{currentWord.display}</div>
          {!currentWord.isEnglish && (
            <div className="word-reading">{currentWord.reading}</div>
          )}

          <div className="romaji-line" aria-label="ローマ字入力ガイド">
            <span className="romaji-typed">{typed}</span>
            <span className="romaji-remaining">{remaining}</span>
          </div>

          <div className="next-key-hint">
            次のキー:{' '}
            {expectedKeys.map((k) => (
              <kbd key={k} className="key-cap">
                {k === ' ' ? 'SPACE' : k.toUpperCase()}
              </kbd>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
};
