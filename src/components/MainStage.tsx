import React from 'react';
import { SkipForward } from 'lucide-react';
import { MinionTrait } from '../data/cards';
import { EGG_RARITIES } from '../data/eggs';
import { CATEGORY_LABELS } from '../data/words';
import { formatNumber, formatPps } from '../engine/format';
import {
  getComboMultiplier,
  getMaxComboCap,
  PlayerBattleStats,
} from '../engine/gameMath';
import { TypingSession } from '../engine/romaji';
import { IS_LOCALHOST, SESSION_EGGS_TARGET } from '../hooks/useGameEngine';
import { ActiveBuff, EggWeakness, GameState, HordeEgg, ShellShard, WordItem } from '../types/game';
import { GoldCoinSvg } from './GemIcon';

const WEAKNESS_LABEL: Record<EggWeakness, string> = {
  none: '',
  rapid: '⚡連撃弱点',
  breaker: '🔨殻砕き弱点',
  aoe: '🔥全体弱点',
  treasure: '💰お宝弱点',
};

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
  hordeEggs: HordeEgg[];
  selectedEggId: number;
  playerHitFlash: boolean;
  minionPulseId: string | null;
  minionAttackFx: {
    id: number;
    cardId: string;
    trait: MinionTrait;
    targetEggId: number;
    dashDx: number;
    dashDy: number;
  } | null;
  minionHealInfo: { streak: number; cooldown: number };
  battleStats: PlayerBattleStats;
  onSelectEgg: (eggId: number) => void;
  sessionEggsDone: number;
  isVictoryLinger: boolean;
  turnPhase: 'typing' | 'attacking' | 'enemy_turn';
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
  hordeEggs,
  selectedEggId,
  playerHitFlash,
  minionPulseId,
  minionAttackFx,
  minionHealInfo,
  battleStats,
  onSelectEgg,
  sessionEggsDone,
  isVictoryLinger,
  turnPhase,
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

  const targetEgg =
    hordeEggs.find((e) => !e.isShattered && e.id === selectedEggId) ??
    hordeEggs.find((e) => !e.isShattered);
  const playerHp = Math.min(battleStats.maxHp, state.playerHp ?? battleStats.maxHp);
  const playerHpPct = Math.max(0, Math.min(100, (playerHp / Math.max(1, battleStats.maxHp)) * 100));

  const isHatchedReveal = Boolean(justHatchedInfo) && hordeEggs.length === 0;
  const eggRarity =
    EGG_RARITIES[targetEgg?.rarity || state.currentEggRarity || 'normal'] ?? EGG_RARITIES.normal;
  const targetHpRatio = targetEgg ? Math.max(0, 1 - targetEgg.hp / Math.max(1, targetEgg.maxHp)) : 0;
  const crackGlow = !isHatchedReveal && targetHpRatio >= 0.5 ? (targetHpRatio - 0.5) * 2 : 0;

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
            <span className="combo-hud-session">
              🥚 {sessionEggsDone}/{state.sessionTarget || SESSION_EGGS_TARGET}
            </span>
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

      {/* Centerpiece: Egg Horde Battle Arena */}
      <section className="medal-centerpiece" aria-label="卵の大群バトル">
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

          {/* Shattering eggshell shards (48 varied sizes & shapes with gravity arc) + shockwave at exact egg position */}
          {shellShards.length > 0 && (
            <div className="shell-shard-emitter" aria-hidden="true">
              {Array.from(
                new Map(
                  shellShards.map((s) => [
                    `${Math.round(s.originX ?? 0)}_${Math.round(s.originY ?? 0)}`,
                    { x: s.originX, y: s.originY },
                  ])
                ).entries()
              ).map(([key, pos]) => (
                <div
                  key={key}
                  className="hatch-shockwave"
                  style={
                    pos.x !== undefined && pos.y !== undefined
                      ? { left: `${pos.x}px`, top: `${pos.y}px` }
                      : { left: '50%', top: '45%' }
                  }
                />
              ))}
              {shellShards.map((s) => (
                <div
                  key={s.id}
                  className="shell-shard-origin"
                  style={{
                    left: `${(s.originX ?? window.innerWidth * 0.5) + s.startX}px`,
                    top: `${(s.originY ?? window.innerHeight * 0.4) + s.startY}px`,
                  }}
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

          {hordeEggs.length === 0 && isHatchedReveal ? (
            <button
              ref={eggCenterRef}
              type="button"
              className={`big-cookie-btn ${auraStageClass} no-click-cursor`}
              aria-label="報酬演出中"
            >
              {justHatchedInfo?.prizeType === 'key' ? (
                <div className="hatched-prize-reveal">
                  <span className="hatched-key-solo" aria-label="宝箱の鍵ゲット">🗝️</span>
                </div>
              ) : (
                <div className="hatched-prize-reveal" aria-hidden="true" />
              )}
            </button>
          ) : (
            <div className="horde-formation" role="group" aria-label="卵の大群">
              {hordeEggs.map((egg) => {
                if (egg.isShattered) {
                  return (
                    <div
                      key={egg.id}
                      data-egg-id={egg.id}
                      className={`horde-egg-card size-${egg.size} is-shattered`}
                    >
                      <div className="horde-egg-tags" />
                      <div className="horde-egg-bars">
                        <div className="horde-egg-name is-prize">
                          {egg.hatchedPrize?.rewardText ?? '💥 撃破!'}
                        </div>
                      </div>
                      <div className="horde-egg-visual is-shattered-visual">
                        {egg.hatchedPrize?.prizeType === 'key' ? (
                          <span className="shattered-prize-icon" aria-label="宝箱の鍵">🗝️</span>
                        ) : egg.hatchedPrize?.prizeType === 'gem' ? (
                          <span
                            className="shattered-prize-icon"
                            style={{ filter: `drop-shadow(0 0 14px ${egg.hatchedPrize.gemColor ?? '#38bdf8'})` }}
                            aria-label="宝石"
                          >
                            💎
                          </span>
                        ) : (
                          <span className="shattered-prize-icon" aria-label="金貨">🪙</span>
                        )}
                      </div>
                    </div>
                  );
                }

                const isTarget = egg.id === (targetEgg?.id ?? -1);
                const dmgRatio = Math.max(0, 1 - egg.hp / Math.max(1, egg.maxHp));
                const eCrack =
                  dmgRatio <= 0
                    ? 0
                    : dmgRatio >= 0.75
                      ? 4
                      : dmgRatio >= 0.5
                        ? 3
                        : dmgRatio >= 0.25
                          ? 2
                          : 1;
                const eRarity = EGG_RARITIES[egg.rarity] ?? EGG_RARITIES.normal;
                const hpPct = Math.max(0, Math.min(100, (egg.hp / Math.max(1, egg.maxHp)) * 100));

                return (
                  <button
                    key={egg.id}
                    data-egg-id={egg.id}
                    ref={isTarget ? eggCenterRef : undefined}
                    type="button"
                    className={`horde-egg-card size-${egg.size} ${eRarity.auraClass} ${isTarget ? 'is-targeted' : ''} ${egg.isLunging ? 'is-lunging' : ''} ${isTarget && cookiePulse ? 'is-pulsing' : ''}`}
                    onClick={(e) => {
                      onSelectEgg(egg.id);
                      if (IS_LOCALHOST && isTarget) {
                        onCookieClick(e);
                      }
                    }}
                    title={`${egg.name} (HP ${egg.hp}/${egg.maxHp} / DEF ${egg.def} / ATK ${egg.atk})`}
                  >
                    <div className="horde-egg-tags">
                      {isTarget && <span className="target-tag">🎯</span>}
                      {egg.size === 'boss' && <span className="boss-tag">BOSS</span>}
                      {egg.weakness !== 'none' && (
                        <span className="weakness-tag">{WEAKNESS_LABEL[egg.weakness]}</span>
                      )}
                    </div>

                    <div className="horde-egg-bars">
                      <div className="horde-egg-name">{egg.name}</div>
                      <div className="horde-hp-track">
                        <div className="horde-hp-fill" style={{ width: `${hpPct}%` }} />
                      </div>
                      <div className="horde-hp-text">
                        HP {egg.hp}/{egg.maxHp} · 防{egg.def}
                      </div>
                    </div>

                    <div className="horde-egg-visual">
                      <img
                        src="/assets/egg-1.png"
                        alt={egg.name}
                        className={`big-cookie-img ${eRarity.eggCssClass} ${eCrack >= 4 ? 'is-about-to-break' : ''}`}
                        draggable={false}
                      />
                      {eCrack > 0 && (
                        <div
                          className={`egg-crack-mask-layer ${eCrack >= 4 ? 'is-about-to-break' : ''}`}
                          aria-hidden="true"
                          style={{
                            filter:
                              isTarget && crackGlow > 0
                                ? `drop-shadow(0 0 ${4 + crackGlow * 8}px rgba(253, 224, 71, ${0.5 + crackGlow * 0.5}))`
                                : undefined,
                          }}
                        >
                          {eCrack >= 1 && (
                            <img src="/assets/crack-2.png" alt="" className="egg-crack-img egg-crack-stage-1" draggable={false} />
                          )}
                          {eCrack >= 2 && (
                            <img src="/assets/crack-3.png" alt="" className="egg-crack-img egg-crack-stage-2" draggable={false} />
                          )}
                          {eCrack >= 3 && (
                            <img src="/assets/crack-1.png" alt="" className="egg-crack-img egg-crack-stage-3" draggable={false} />
                          )}
                          {eCrack >= 4 && (
                            <>
                              <img src="/assets/crack-1.png" alt="" className="egg-crack-img egg-crack-stage-4a" draggable={false} />
                              <img src="/assets/crack-3.png" alt="" className="egg-crack-img egg-crack-stage-4b" draggable={false} />
                            </>
                          )}
                        </div>
                      )}
                      {minionAttackFx &&
                        (minionAttackFx.targetEggId === egg.id ||
                          minionAttackFx.trait === 'aoe') && (
                          <div
                            key={minionAttackFx.id}
                            className={`minion-hit-fx trait-${minionAttackFx.trait}`}
                            aria-hidden="true"
                          >
                            <span className="minion-hit-burst">
                              {minionAttackFx.trait === 'rapid'
                                ? '⚡'
                                : minionAttackFx.trait === 'breaker'
                                  ? '💥'
                                  : minionAttackFx.trait === 'aoe'
                                    ? '🔥'
                                    : '✨'}
                            </span>
                          </div>
                        )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Victory Celebration Overlay & Confetti */}
        {isVictoryLinger && (
          <div className="victory-overlay" aria-live="polite">
            <div className="confetti-layer" aria-hidden="true">
              {Array.from({ length: 36 }).map((_, idx) => (
                <span
                  key={idx}
                  className="confetti-piece"
                  style={
                    {
                      '--cx': `${(idx * 29 + 7) % 100}%`,
                      '--cdelay': `${(idx % 9) * 0.09}s`,
                      '--cdur': `${1.8 + (idx % 5) * 0.3}s`,
                      '--crot': `${(idx * 73) % 360}deg`,
                      '--ccolor': ['#facc15', '#38bdf8', '#c084fc', '#f472b6', '#34d399', '#fb7185'][
                        idx % 6
                      ],
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>
            <div className="victory-banner">
              <div className="victory-title">VICTORY!!</div>
              <div className="victory-sub">✨ すべての卵を打ち砕いた！！ ✨</div>
            </div>
          </div>
        )}

        {/* Player HP & Equipped Minions Bar */}
        <div className={`battle-status-strip ${playerHitFlash ? 'is-hit' : ''}`}>
          <div className="player-hp-box">
            <div className="player-hp-top">
              <span>❤️ プレイヤーHP: <strong>{playerHp} / {battleStats.maxHp}</strong></span>
              <span className="player-mini-stats">
                ⚔️{battleStats.atk} · 🛡️{battleStats.def} · ⚡{battleStats.spd}
              </span>
            </div>
            <div className="player-hp-track">
              <div className="player-hp-fill" style={{ width: `${playerHpPct}%` }} />
            </div>
          </div>

          <div className="equipped-minions-strip" aria-label="武器とおともデッキ（5枠）">
            {(() => {
              const weapon = battleStats.equippedGear.weapon;
              const isWeaponAttacking = minionPulseId === 'player_weapon';
              const wDashStyle =
                isWeaponAttacking && minionAttackFx?.cardId === 'player_weapon'
                  ? ({
                      '--dash-x': `${minionAttackFx.dashDx}px`,
                      '--dash-y': `${minionAttackFx.dashDy}px`,
                    } as React.CSSProperties)
                  : undefined;
              return (
                <div
                  data-minion-id="player_weapon"
                  className={`minion-badge is-weapon ${isWeaponAttacking ? 'is-attacking' : ''}`}
                  style={wDashStyle}
                  title={weapon ? `装備武器: ${weapon.name} (ATK +${weapon.atk})` : '素手 (武器未装備)'}
                >
                  <div className="weapon-slot-icon">{weapon ? weapon.icon : '✊'}</div>
                  <span className="minion-badge-tag">
                    {weapon ? `⚔️${battleStats.atk}` : '素手'}
                  </span>
                </div>
              );
            })()}
            {Array.from({ length: 5 }).map((_, slotIdx) => {
              const m = battleStats.equippedMinions[slotIdx];
              if (!m) {
                return (
                  <div
                    key={`empty-${slotIdx}`}
                    className="minion-badge is-empty"
                    title="拠点のデッキ編集でカードをセットできます"
                  >
                    <span className="minion-empty-plus">＋</span>
                    <span className="minion-empty-label">空き</span>
                  </div>
                );
              }
              const isAttacking = minionPulseId === m.card.id;
              const dashStyle =
                isAttacking && minionAttackFx?.cardId === m.card.id
                  ? ({
                      '--dash-x': `${minionAttackFx.dashDx}px`,
                      '--dash-y': `${minionAttackFx.dashDy}px`,
                    } as React.CSSProperties)
                  : undefined;
              return (
                <div
                  key={m.card.id}
                  data-minion-id={m.card.id}
                  className={`minion-badge ${isAttacking ? 'is-attacking' : ''}`}
                  style={dashStyle}
                  title={`${m.card.name} Lv.${m.level} (${m.card.traitLabel})`}
                >
                  <img src={m.card.image} alt={m.card.name} />
                  {m.card.trait === 'treasure' ? (
                    <span className="minion-badge-tag">
                      {minionHealInfo.cooldown > 0
                        ? `⏳${minionHealInfo.cooldown}`
                        : `💚${minionHealInfo.streak}/5`}
                    </span>
                  ) : (
                    <span className="minion-badge-tag">Lv.{m.level}</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bottom: Typing Problem Area (exact pixel-locked footprint across all phases) */}
      <section className="typing-stage">
        <div className={`word-box ${missShake ? 'is-shake' : ''}`}>
          <div
            className="word-box-content"
            style={{
              visibility: isVictoryLinger || turnPhase !== 'typing' ? 'hidden' : 'visible',
            }}
          >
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

          {(isVictoryLinger || turnPhase !== 'typing') && (
            <div className="word-box-turn-state is-overlay" aria-live="polite">
              <div className="word-display">
                {isVictoryLinger
                  ? '🏆 VICTORY!!'
                  : turnPhase === 'attacking'
                    ? '⚔️ 攻撃ターン！'
                    : '💢 敵の反撃！！'}
              </div>
              <div className="word-reading">
                {isVictoryLinger
                  ? 'すべての卵を打ち砕いた！'
                  : turnPhase === 'attacking'
                    ? '武器とおともが総攻撃中…'
                    : '攻撃を受け止めろ！'}
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  );
};
