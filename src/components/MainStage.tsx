import React from 'react';
import { SkipForward } from 'lucide-react';
import { EGG_RARITIES } from '../data/eggs';
import { CATEGORY_LABELS } from '../data/words';
import { formatNumber, formatPps } from '../engine/format';
import { getComboMultiplier, getMaxComboCap } from '../engine/gameMath';
import { TypingSession } from '../engine/romaji';
import { IS_LOCALHOST, SESSION_EGGS_TARGET } from '../hooks/useGameEngine';
import { ActiveBuff, GameState, ShellShard, WordItem } from '../types/game';
import { GoldCoinSvg } from './GemIcon';

const SHARD_POLYGONS = [
  '5,2 24,7 18,24 3,16',
  '2,9 15,2 26,12 19,25 7,21',
  '8,1 25,6 22,22 3,19',
  '3,5 21,2 26,18 11,26 1,14',
];

interface MainStageProps {
  state: GameState;
  totalPps: number;
  clickPower: number;
  currentKps: number;
  haloOpacity: number;
  justHatchedInfo: {
    id: number;
    prizeType: 'coin' | 'gem' | 'key';
    gemColor?: string;
    bonusCoins: number;
    gotKey: boolean;
    rewardText: string;
  } | null;
  sessionEggsDone: number;
  buffs: ActiveBuff[];
  shellShards: ShellShard[];
  eggCenterRef: React.RefObject<HTMLButtonElement | null>;
  cookiePulse: boolean;
  currentWord: WordItem;
  typingSession: TypingSession;
  typingRevision: number;
  missShake: boolean;
  onCookieClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onSkipWord: () => void;
}

export const MainStage: React.FC<MainStageProps> = ({
  state,
  totalPps,
  clickPower,
  currentKps,
  haloOpacity,
  justHatchedInfo,
  sessionEggsDone,
  buffs,
  shellShards,
  eggCenterRef,
  cookiePulse,
  currentWord,
  typingSession,
  typingRevision,
  missShake,
  onCookieClick,
  onSkipWord,
}) => {
  void typingRevision;
  const typed = typingSession.typedRomaji;
  const remaining = typingSession.remainingRomajiGuide;
  const expectedKeys = typingSession.nextExpectedChars;

  const comboMult = getComboMultiplier(state.currentCombo, state);
  const maxCap = getMaxComboCap(state);
  const isFever = comboMult >= 5;
  const comboProgress = Math.min(100, ((comboMult - 1) / Math.max(1, maxCap - 1)) * 100);

  // Fast egg-hatching cycle (30 -> 80 -> 150 -> ... -> max 1000 hits)
  const eggProgress = state.eggProgress || 0;
  const eggTarget = state.eggTarget || 30;
  const hatchRatio = Math.min(1, eggProgress / eggTarget);
  const eggsHatched = state.eggsHatched || 0;

  const isHatchedReveal = Boolean(justHatchedInfo);
  const eggRarity = EGG_RARITIES[state.currentEggRarity || 'normal'] ?? EGG_RARITIES.normal;
  const crackLevel =
    isHatchedReveal || eggProgress === 0
      ? 0
      : hatchRatio >= 0.75
        ? 4
        : hatchRatio >= 0.5
          ? 3
          : hatchRatio >= 0.25
            ? 2
            : 1;
  const isAboutToBreak = crackLevel >= 4;
  const crackGlow = !isHatchedReveal && hatchRatio >= 0.5 ? (hatchRatio - 0.5) * 2 : 0;

  const auraStageClass = isHatchedReveal ? 'stage-golden' : eggRarity.auraClass;

  return (
    <main className="main-stage">
      {/* Top HUD: Unified Gold Coins & Combo */}
      <div className="hud-bar">
        <div className="score-card-compact">
          <div className="score-main score-main-coins">
            <GoldCoinSvg size={28} />
            <span>{formatNumber(state.cookies)}</span>
            <span className="score-unit-inline">金貨</span>
          </div>
          <div className="score-sub-row">
            <span>毎秒: <strong>{formatPps(totalPps)}</strong></span>
            <span>1打鍵: <strong>{formatNumber(clickPower)}</strong></span>
            <span>速度: <strong>{currentKps.toFixed(1)}</strong>/s</span>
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

      {/* Centerpiece: Fast-Cycling Hatching Egg -> Gold Burst & Rare Key */}
      <section className="medal-centerpiece" aria-label="割れる卵">
        <div className="evolution-badge-row">
          <span className="evolution-level-badge">
            {isHatchedReveal
              ? justHatchedInfo?.prizeType === 'key'
                ? '🥚💥 大当たり！🗝️鍵ゲット！！'
                : justHatchedInfo?.prizeType === 'gem'
                  ? '🥚💥 3D宝石出現！！'
                  : '🥚💥 ババアコイン出現！！'
              : `${eggRarity.badge} (割った数: ${eggsHatched})`}
          </span>
          <span className="senbei-counter-badge">
            🥚 今回の卵: <strong>{sessionEggsDone} / {state.sessionTarget || SESSION_EGGS_TARGET}</strong> 個
          </span>
        </div>

        <div
          className={`medal-arena ${auraStageClass} ${isFever ? 'is-fever' : ''} ${cookiePulse ? 'is-pulsing' : ''} ${isHatchedReveal ? 'is-hatch-shake' : ''}`}
          style={{ '--combo-glow': Math.min(1, state.currentCombo / 60) } as React.CSSProperties}
        >
          {/* Dynamic rotating sacred halo behind the object */}
          <div
            className="sacred-halo-layer"
            aria-hidden="true"
            style={{ opacity: haloOpacity }}
          >
            <div className="halo-rays" />
            <svg className="halo-geometry" viewBox="0 0 200 200">
              <circle cx="100" cy="100" r="88" fill="none" stroke="currentColor" strokeWidth="1.2" strokeDasharray="6 4" />
              <circle cx="100" cy="100" r="72" fill="none" stroke="currentColor" strokeWidth="0.8" />
              <polygon points="100,12 176,144 24,144" fill="none" stroke="currentColor" strokeWidth="0.9" />
              <polygon points="100,188 24,56 176,56" fill="none" stroke="currentColor" strokeWidth="0.9" />
            </svg>
          </div>

          {/* Shattering eggshell shards (48 varied sizes & shapes with gravity arc) + shockwave */}
          {shellShards.length > 0 && (
            <div className="shell-shard-emitter" aria-hidden="true">
              <div className="hatch-shockwave" />
              {shellShards.map((s) => (
                <div
                  key={s.id}
                  className="shell-shard-origin"
                  style={{ left: `${s.startX}px`, top: `${s.startY}px` }}
                >
                  <div
                    className="shell-shard-x"
                    style={
                      {
                        '--dx': `${s.dx}px`,
                        animationDuration: `${s.duration}s`,
                      } as React.CSSProperties
                    }
                  >
                    <div
                      className="shell-shard-y"
                      style={
                        {
                          '--peak-y': `${s.peakY}px`,
                          '--end-y': `${s.endY}px`,
                          '--rot': `${s.rot}deg`,
                          animationDuration: `${s.duration}s`,
                        } as React.CSSProperties
                      }
                    >
                      <svg
                        width={s.size}
                        height={s.size}
                        viewBox="0 0 28 28"
                        className="shell-shard"
                      >
                        <polygon
                          points={SHARD_POLYGONS[s.shapeIdx % SHARD_POLYGONS.length]}
                          fill="#f7f1e3"
                          stroke="#bda788"
                          strokeWidth="1.6"
                        />
                        <polygon points="5,4 19,8 12,15" fill="#ffffff" fillOpacity="0.65" />
                      </svg>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <button
            ref={eggCenterRef}
            type="button"
            className={`big-cookie-btn ${auraStageClass} ${cookiePulse ? 'is-pulsing' : ''} ${isFever ? 'is-fever' : ''} ${!IS_LOCALHOST || isHatchedReveal ? 'no-click-cursor' : ''}`}
            onClick={IS_LOCALHOST && !isHatchedReveal ? onCookieClick : undefined}
            aria-label={IS_LOCALHOST && !isHatchedReveal ? '卵を叩く（localhost検証用）' : '神秘の卵'}
          >
            {isHatchedReveal ? (
              justHatchedInfo?.prizeType === 'key' ? (
                <div className="hatched-prize-reveal">
                  <span className="hatched-key-solo" aria-label="宝箱の鍵ゲット">🗝️</span>
                </div>
              ) : (
                /* 3D Coin / 3D Gem floats in the WebGpuCoinsCanvas right here! */
                <div className="hatched-prize-reveal" aria-hidden="true" />
              )
            ) : (
              <>
                <img
                  src="/assets/egg-1.png"
                  alt={eggRarity.name}
                  className={`big-cookie-img ${eggRarity.eggCssClass} ${isAboutToBreak ? 'is-about-to-break' : ''}`}
                  draggable={false}
                />
                {crackLevel > 0 && (
                  <div
                    className={`egg-crack-mask-layer ${isAboutToBreak ? 'is-about-to-break' : ''}`}
                    aria-hidden="true"
                    style={{
                      filter:
                        crackGlow > 0
                          ? `drop-shadow(0 0 ${4 + crackGlow * 10}px rgba(253, 224, 71, ${0.5 + crackGlow * 0.5}))`
                          : undefined,
                    }}
                  >
                    {crackLevel >= 1 && (
                      <img
                        src="/assets/crack-2.png"
                        alt=""
                        className="egg-crack-img egg-crack-stage-1"
                        draggable={false}
                      />
                    )}
                    {crackLevel >= 2 && (
                      <img
                        src="/assets/crack-3.png"
                        alt=""
                        className="egg-crack-img egg-crack-stage-2"
                        draggable={false}
                      />
                    )}
                    {crackLevel >= 3 && (
                      <img
                        src="/assets/crack-1.png"
                        alt=""
                        className="egg-crack-img egg-crack-stage-3"
                        draggable={false}
                      />
                    )}
                    {crackLevel >= 4 && (
                      <>
                        <img
                          src="/assets/crack-1.png"
                          alt=""
                          className="egg-crack-img egg-crack-stage-4a"
                          draggable={false}
                        />
                        <img
                          src="/assets/crack-3.png"
                          alt=""
                          className="egg-crack-img egg-crack-stage-4b"
                          draggable={false}
                        />
                      </>
                    )}
                  </div>
                )}
              </>
            )}
          </button>
        </div>

        <div className="evolution-progress-wrap">
          {isHatchedReveal ? (
            <div className="evolution-next-label is-max">
              {justHatchedInfo?.rewardText}
            </div>
          ) : (
            <>
              <div className="evolution-next-label">
                卵が割れるまで: <strong>{eggProgress} / {eggTarget} 単語</strong>（あと{' '}
                {Math.max(0, eggTarget - eggProgress)} 問！）
              </div>
              <div className="evolution-bar-track">
                <div
                  className="evolution-bar-fill"
                  style={{ width: `${hatchRatio * 100}%` }}
                />
              </div>
            </>
          )}
        </div>
      </section>

      {/* Bottom: Typing Problem Area */}
      <section className="typing-stage">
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
