import React, { useEffect, useRef, useState } from 'react';
import { ACHIEVEMENTS } from '../data/achievements';
import { CardDef, CARDS, getCardUpgradeReq } from '../data/cards';
import { EQUIPMENT_RARITY_META, getEquipmentSalvageCoins } from '../data/equipment';
import { GEMS } from '../data/gems';
import { formatNumber } from '../engine/format';
import {
  getCardBonusMultiplier,
  getGemBonusMultiplier,
  getPlayerBattleStats,
  getTotalPotentialPrestigeChips,
} from '../engine/gameMath';
import { EquipmentItem, EquipmentSlot, GameState, SessionSummary } from '../types/game';
import { GemSvg } from './GemIcon';
import { TradingCard } from './TradingCard';

export type ActiveModalType =
  | 'achievements'
  | 'interval'
  | 'chest'
  | 'cards'
  | 'gear'
  | 'gems'
  | 'stats'
  | 'prestige'
  | 'settings'
  | null;

interface ModalsProps {
  activeModal: ActiveModalType;
  onClose: () => void;
  state: GameState;
  sessionSummary: SessionSummary | null;
  onStartNextSession: () => void;
  onSetSessionTarget: (count: number) => void;
  onOpenChest: () => { card: CardDef; gear: EquipmentItem } | null;
  onToggleEquipMinion: (cardId: string) => void;
  onUpgradeMinionCard: (cardId: string) => boolean;
  onEquipGear: (itemId: string) => void;
  onSalvageGear: (itemId: string) => void;
  onAscend: () => void;
  onToggleSound: () => void;
  onToggleReducedFx: () => void;
  onExportSave: () => string;
  onImportSave: (data: string) => boolean;
  onHardReset: () => void;
}

export const Modals: React.FC<ModalsProps> = ({
  activeModal,
  onClose,
  state,
  sessionSummary,
  onStartNextSession,
  onSetSessionTarget,
  onOpenChest,
  onToggleEquipMinion,
  onUpgradeMinionCard,
  onEquipGear,
  onSalvageGear,
  onAscend,
  onToggleSound,
  onToggleReducedFx,
  onExportSave,
  onImportSave,
  onHardReset,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [importText, setImportText] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [openedChest, setOpenedChest] = useState<{ card: CardDef; gear: EquipmentItem } | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (activeModal) {
      setStatusMsg('');
      setConfirmReset(false);
      setOpenedChest(null);
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [activeModal]);

  const handleClose = () => {
    if (dialogRef.current) {
      dialogRef.current.returnValue = '';
    }
    onClose();
  };

  const accuracy =
    state.totalKeystrokes + state.totalMisses > 0
      ? ((state.totalKeystrokes / (state.totalKeystrokes + state.totalMisses)) * 100).toFixed(1)
      : '100.0';

  const totalPotential = getTotalPotentialPrestigeChips(state.totalCookiesAllTime);
  const pendingChips = Math.max(0, totalPotential - state.prestigeChips);
  const collectedKinds = GEMS.filter((g) => (state.collectedGems?.[g.id] || 0) > 0).length;
  const gemBonusPct = Math.round((getGemBonusMultiplier(state) - 1) * 100);
  const collectedCardKinds = CARDS.filter((c) => (state.collectedCards?.[c.id] || 0) > 0).length;
  const cardBonusPct = Math.round((getCardBonusMultiplier(state) - 1) * 100);
  const battleStats = getPlayerBattleStats(state);
  const equippedMinions = state.equippedMinions || [];
  const inventory = state.equipmentInventory || [];
  const equippedIds = new Set(Object.values(state.equippedGear || {}).filter(Boolean));

  return (
    <dialog
      ref={dialogRef}
      className="game-dialog"
      aria-labelledby="modal-title"
      onClose={handleClose}
    >
      <div className="dialog-header">
        <h1 id="modal-title" className="dialog-title">
          {activeModal === 'interval' && '🏁 成績発表'}
          {activeModal === 'achievements' && `🏆 実績 (${state.achievements.length}/${ACHIEVEMENTS.length})`}
          {activeModal === 'chest' && `🧰 伝説の宝箱 (🗝️ 所持鍵: ${state.keyCount || 0}本)`}
          {activeModal === 'cards' && `🃏 ババア＆モンスター図鑑 (${collectedCardKinds}/${CARDS.length})`}
          {activeModal === 'gear' && `⚔️ 装備（ギア）管理`}
          {activeModal === 'gems' && `💎 神秘の宝石図鑑 (${collectedKinds}/${GEMS.length})`}
          {activeModal === 'stats' && '📊 統計データ'}
          {activeModal === 'prestige' && '🕊️ 転生（昇天）システム'}
          {activeModal === 'settings' && '⚙️ 設定・セーブ管理'}
        </h1>
        <form method="dialog">
          <button type="submit" className="dialog-close-btn" aria-label="閉じる" autoFocus>
            ✕
          </button>
        </form>
      </div>

      <div className="dialog-body">
        {activeModal === 'interval' && sessionSummary && (
          <div className="interval-panel">
            <div className="interval-hero">
              <div className="interval-kps-box">
                <div className="interval-kps-label">平均タイピング速度</div>
                <div className="interval-kps-val">
                  {sessionSummary.kps.toFixed(2)} <small>打鍵/秒</small>
                </div>
                {sessionSummary.isNewBestKps && (
                  <span className="new-record-badge">🎉 NEW RECORD!!</span>
                )}
              </div>
              <div className="interval-metrics-grid">
                <div className="interval-metric">
                  <span>クリア時間</span>
                  <strong>{sessionSummary.durationSec.toFixed(1)} 秒</strong>
                </div>
                <div className="interval-metric">
                  <span>総タイプ数</span>
                  <strong>{sessionSummary.keystrokes.toLocaleString()} 打鍵</strong>
                </div>
                <div className="interval-metric">
                  <span>正確率 / 最高コンボ</span>
                  <strong>{sessionSummary.accuracy.toFixed(1)}% / {sessionSummary.maxCombo}</strong>
                </div>
                <div className="interval-metric">
                  <span>稼いだコイン</span>
                  <strong className="highlight-gold">🪙 {formatNumber(sessionSummary.coinsEarned)} 枚</strong>
                </div>
                <div className="interval-metric">
                  <span>クリア単語 / 割った卵</span>
                  <strong>{sessionSummary.wordsCompleted}問 / 🥚{sessionSummary.eggsHatched}個</strong>
                </div>
                <div className="interval-metric">
                  <span>宝石 / 鍵</span>
                  <strong>💎 {sessionSummary.gemsEarned}個 / 🗝️ {sessionSummary.keysEarned}本</strong>
                </div>
              </div>
            </div>

            <button
              type="button"
              className="next-session-btn"
              onClick={onStartNextSession}
              autoFocus
            >
              🏠 拠点へ戻る
            </button>
          </div>
        )}

        {activeModal === 'achievements' && (
          <>
            <p className="dialog-desc">
              実績を1つ解除するごとに、全生産量が <strong>+4%</strong> アップ！（現在: +{state.achievements.length * 4}%）
            </p>
            <div className="achievements-grid">
              {ACHIEVEMENTS.map((ach) => {
                const unlocked = state.achievements.includes(ach.id);
                return (
                  <div key={ach.id} className={`ach-card ${unlocked ? 'unlocked' : 'locked'}`}>
                    <div className="ach-icon">{unlocked ? ach.icon : '❓'}</div>
                    <div className="ach-info">
                      <div className="ach-name">{unlocked ? ach.name : '？？？'}</div>
                      <div className="ach-desc">{ach.description}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {activeModal === 'chest' && (
          <div className="chest-panel">
            <p className="dialog-desc">
              卵が割れた時に出る <strong>🗝️ 宝箱の鍵</strong> を使って、<strong>ミニオンカード</strong> と <strong>装備品（ギア）</strong> を同時に手に入れよう！
            </p>
            <div className="chest-stage">
              {openedChest ? (
                <div className="chest-result-wrap">
                  <div className="chest-result-banner">✨ 宝箱からカード＆装備が出現！！ ✨</div>
                  <div className="chest-dual-drop">
                    <TradingCard card={openedChest.card} size="large" />
                    <div
                      className="gear-item-card is-drop"
                      style={{
                        borderColor: EQUIPMENT_RARITY_META[openedChest.gear.rarity].color,
                      }}
                    >
                      <div className="gear-item-head">
                        <span className="gear-icon">{openedChest.gear.icon}</span>
                        <div>
                          <div
                            className="gear-rarity"
                            style={{ color: EQUIPMENT_RARITY_META[openedChest.gear.rarity].color }}
                          >
                            {EQUIPMENT_RARITY_META[openedChest.gear.rarity].label}
                          </div>
                          <div className="gear-name">{openedChest.gear.name}</div>
                        </div>
                      </div>
                      <div className="gear-stats">
                        {openedChest.gear.atk > 0 && <span>⚔️攻撃 +{openedChest.gear.atk}</span>}
                        {openedChest.gear.def > 0 && <span>🛡️防御 +{openedChest.gear.def}</span>}
                        {openedChest.gear.hp > 0 && <span>❤️HP +{openedChest.gear.hp}</span>}
                        {openedChest.gear.spd > 0 && <span>⚡速度 +{openedChest.gear.spd}</span>}
                        {openedChest.gear.critChance > 0 && <span>💥会心 +{openedChest.gear.critChance}%</span>}
                        {openedChest.gear.splashPct > 0 && <span>🌊範囲 +{openedChest.gear.splashPct}%</span>}
                        {openedChest.gear.coinBonusPct > 0 && <span>🪙金貨 +{openedChest.gear.coinBonusPct}%</span>}
                      </div>
                      <div className="gear-flavor">{openedChest.gear.flavor}</div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="chest-closed-icon">🧰</div>
              )}
            </div>
            <button
              type="button"
              disabled={(state.keyCount || 0) <= 0}
              className="open-chest-btn"
              onClick={() => {
                const res = onOpenChest();
                if (res) setOpenedChest(res);
              }}
            >
              {(state.keyCount || 0) > 0
                ? `🗝️ 鍵を1本使って宝箱を開ける！（残り ${state.keyCount} 本）`
                : '鍵がありません（卵を割って鍵を手に入れよう！）'}
            </button>
          </div>
        )}

        {activeModal === 'cards' && (
          <>
            <p className="dialog-desc">
              最大<strong>5枚</strong>までデッキに編成して卵割りに協力させよう！同じカード＋コインで<strong>レベルアップ</strong>も可能！
              （デッキ編成中: <strong>{equippedMinions.length}/5</strong> / 生産ボーナス: <strong>+{cardBonusPct}%</strong>）
            </p>
            <div className="deck-slots-bar" aria-label="現在のデッキ編成">
              {Array.from({ length: 5 }).map((_, idx) => {
                const cid = equippedMinions[idx];
                const card = cid ? CARDS.find((c) => c.id === cid) : undefined;
                const lv = cid ? state.cardLevels?.[cid] || 1 : 1;
                if (!card) {
                  return (
                    <div key={`deck-empty-${idx}`} className="deck-slot-pill is-empty">
                      <span>スロット{idx + 1}</span>
                      <small>空き</small>
                    </div>
                  );
                }
                return (
                  <button
                    key={card.id}
                    type="button"
                    className="deck-slot-pill is-filled"
                    onClick={() => onToggleEquipMinion(card.id)}
                    title="クリックでデッキから外す"
                  >
                    <img src={card.image} alt={card.name} />
                    <div className="deck-slot-meta">
                      <strong>{card.name}</strong>
                      <small>Lv.{lv} · クリックで外す</small>
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="cards-grid">
              {CARDS.map((card) => {
                const count = state.collectedCards?.[card.id] || 0;
                const level = state.cardLevels?.[card.id] || 1;
                const isEquipped = equippedMinions.includes(card.id);
                const req = getCardUpgradeReq(level);
                const canUpgrade = count >= req.copies && state.cookies >= req.coins;
                return (
                  <div key={card.id} className="card-slot-wrap">
                    <TradingCard
                      card={card}
                      count={count}
                      level={level}
                      equipped={isEquipped}
                      locked={count === 0}
                    />
                    {count > 0 && (
                      <div className="card-actions-row">
                        <button
                          type="button"
                          className={`card-action-btn ${isEquipped ? 'is-equipped' : ''}`}
                          onClick={() => onToggleEquipMinion(card.id)}
                        >
                          {isEquipped ? '✓ デッキ中(外す)' : 'デッキに入れる'}
                        </button>
                        <button
                          type="button"
                          disabled={!canUpgrade}
                          className="card-action-btn is-upgrade"
                          onClick={() => onUpgradeMinionCard(card.id)}
                          title={`必要: 同カード${req.copies}枚 & コイン${formatNumber(req.coins)}`}
                        >
                          LvUP ({count}/{req.copies}枚 · 🪙{formatNumber(req.coins)})
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}

        {activeModal === 'gear' && (
          <div className="gear-modal-panel">
            <div className="gear-equipped-summary">
              <div className="gear-stats-banner">
                <span>❤️HP {battleStats.maxHp}</span>
                <span>⚔️攻撃 {battleStats.atk}</span>
                <span>🛡️防御 {battleStats.def}</span>
                <span>⚡速度 {battleStats.spd}</span>
                <span>💥会心 {battleStats.critChance}%</span>
                <span>🌊範囲 {battleStats.splashPct}%</span>
              </div>
              <div className="gear-slots-grid">
                {(['weapon', 'armor', 'charm'] as EquipmentSlot[]).map((slot) => {
                  const item = battleStats.equippedGear[slot];
                  const slotLabel = slot === 'weapon' ? '⚔️ 武器' : slot === 'armor' ? '🛡️ 防具' : '🔔 お守り';
                  return (
                    <div key={slot} className="gear-equipped-slot">
                      <div className="gear-slot-label">{slotLabel}</div>
                      {item ? (
                        <div
                          className="gear-slot-item"
                          style={{ borderColor: EQUIPMENT_RARITY_META[item.rarity].color }}
                        >
                          <span>{item.icon} <strong>{item.name}</strong></span>
                          <small>
                            {item.atk > 0 ? `攻+${item.atk} ` : ''}
                            {item.def > 0 ? `防+${item.def} ` : ''}
                            {item.hp > 0 ? `HP+${item.hp} ` : ''}
                            {item.spd > 0 ? `速+${item.spd}` : ''}
                          </small>
                        </div>
                      ) : (
                        <div className="gear-slot-empty">未装備（宝箱から入手！）</div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="gear-inventory-grid">
              {inventory.map((item) => {
                const isEq = equippedIds.has(item.id);
                const rMeta = EQUIPMENT_RARITY_META[item.rarity];
                const salvageVal = getEquipmentSalvageCoins(item);
                return (
                  <div
                    key={item.id}
                    className={`gear-item-card ${isEq ? 'is-equipped' : ''}`}
                    style={{ borderColor: rMeta.color }}
                  >
                    <div className="gear-item-head">
                      <span className="gear-icon">{item.icon}</span>
                      <div>
                        <div className="gear-rarity" style={{ color: rMeta.color }}>
                          {rMeta.label} · {item.slot === 'weapon' ? '武器' : item.slot === 'armor' ? '防具' : 'お守り'}
                        </div>
                        <div className="gear-name">{item.name}</div>
                      </div>
                    </div>
                    <div className="gear-stats">
                      {item.atk > 0 && <span>⚔️攻撃 +{item.atk}</span>}
                      {item.def > 0 && <span>🛡️防御 +{item.def}</span>}
                      {item.hp > 0 && <span>❤️HP +{item.hp}</span>}
                      {item.spd > 0 && <span>⚡速度 +{item.spd}</span>}
                      {item.critChance > 0 && <span>💥会心 +{item.critChance}%</span>}
                      {item.splashPct > 0 && <span>🌊範囲 +{item.splashPct}%</span>}
                      {item.coinBonusPct > 0 && <span>🪙金貨 +{item.coinBonusPct}%</span>}
                    </div>
                    <div className="gear-actions">
                      <button
                        type="button"
                        disabled={isEq}
                        className="gear-btn-equip"
                        onClick={() => onEquipGear(item.id)}
                      >
                        {isEq ? '✓ 装備中' : '装備する'}
                      </button>
                      {!isEq && (
                        <button
                          type="button"
                          className="gear-btn-salvage"
                          onClick={() => onSalvageGear(item.id)}
                        >
                          分解 (+🪙{salvageVal})
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeModal === 'gems' && (
          <>
            <p className="dialog-desc">
              タイピングや卵から宝石が出現すると、<strong>換算レート分の金貨</strong> を即ゲット＆コレクションで全生産量アップ！
              （現在ボーナス: <strong>+{gemBonusPct}%</strong> / 所持金貨: <strong>{formatNumber(state.cookies)}枚</strong>）
            </p>
            <div className="gem-rate-table-wrap">
              <table className="gem-rate-table">
                <thead>
                  <tr>
                    <th>レア</th>
                    <th>宝石名</th>
                    <th>金貨換算レート</th>
                    <th>生産ボーナス</th>
                  </tr>
                </thead>
                <tbody>
                  {GEMS.map((g) => (
                    <tr key={`rate-${g.id}`}>
                      <td><span className="rate-rarity-tag">{g.rarity}</span></td>
                      <td>{g.name}</td>
                      <td className="highlight-gold">🪙 {g.coinValue.toLocaleString()} 枚</td>
                      <td>+{g.bonusPercent}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="achievements-grid">
              {GEMS.map((gem) => {
                const count = state.collectedGems?.[gem.id] || 0;
                const unlocked = count > 0;
                return (
                  <div
                    key={gem.id}
                    className={`ach-card gem-card ${unlocked ? 'unlocked' : 'locked'}`}
                    style={{ borderColor: unlocked ? gem.color : undefined }}
                  >
                    <div className="ach-icon">
                      {unlocked ? (
                        <GemSvg color={gem.color} highlightColor={gem.highlightColor} size={36} />
                      ) : (
                        <GemSvg color="#374151" highlightColor="#6b7280" size={36} />
                      )}
                    </div>
                    <div className="ach-info">
                      <div className="ach-name">
                        {unlocked ? `${gem.name} [${gem.rarity}]` : `？？？ [${gem.rarity}]`}
                        {unlocked && <span className="senbei-count-pill"> ×{count}</span>}
                      </div>
                      <div className="ach-desc">
                        {unlocked
                          ? `${gem.description} (🪙${gem.coinValue.toLocaleString()}枚相当 / 初回+${gem.bonusPercent}%)`
                          : `レート: 🪙${gem.coinValue.toLocaleString()}枚相当`}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {activeModal === 'stats' && (
          <div className="stats-list">
            <div className="stat-row"><span>現在の所持金貨</span><strong>🪙 {formatNumber(state.cookies)}</strong></div>
            <div className="stat-row"><span>今回の周回で稼いだ金貨</span><strong>🪙 {formatNumber(state.totalCookiesRun)}</strong></div>
            <div className="stat-row"><span>全期間トータル金貨</span><strong>🪙 {formatNumber(state.totalCookiesAllTime)}</strong></div>
            <div className="stat-row"><span>累計タイプ文字数</span><strong>{state.totalKeystrokes.toLocaleString()} 文字</strong></div>
            <div className="stat-row"><span>クリアしたお題数</span><strong>{state.totalWordsCompleted.toLocaleString()} 個</strong></div>
            <div className="stat-row"><span>タイプ正確率</span><strong>{accuracy}%</strong></div>
            <div className="stat-row"><span>最高コンボ</span><strong>{state.maxCombo} COMBO</strong></div>
            <div className="stat-row"><span>最高打鍵速度</span><strong>{state.maxKps.toFixed(1)} 打鍵/秒</strong></div>
            <div className="stat-row"><span>ゴールデンババア発動回数</span><strong>{state.goldenClicked} 回</strong></div>
            <div className="stat-row"><span>転生回数 / 伝説のキートップ</span><strong>{state.prestigeCount} 回 / {state.prestigeChips} 個</strong></div>
          </div>
        )}

        {activeModal === 'prestige' && (
          <div className="prestige-panel">
            <p className="dialog-desc">
              累計金貨が <strong>100万</strong> を超えると「転生」が可能になります。
              転生すると所持金貨や施設はリセットされますが、<strong>「伝説のキートップ」</strong>を獲得し、
              1個につき永続で全生産量が <strong>+10%</strong> されます！
            </p>
            <div className="prestige-box">
              <div>現在の伝説のキートップ: <strong>{state.prestigeChips} 個</strong> (+{state.prestigeChips * 10}%)</div>
              <div>今回の転生で獲得できる数: <strong className="highlight-gold">+{pendingChips} 個</strong></div>
            </div>
            <button
              type="button"
              disabled={pendingChips <= 0}
              className="ascend-btn"
              onClick={() => {
                onAscend();
                handleClose();
              }}
            >
              {pendingChips > 0
                ? `🕊️ 転生して +${pendingChips} 個のキートップを得る！`
                : 'まだ転生できません（累計100万金貨が必要）'}
            </button>
          </div>
        )}

        {activeModal === 'settings' && (
          <div className="settings-panel">
            <div className="setting-row">
              <span>効果音（Web Audio シンセSE）</span>
              <button type="button" className="toggle-btn" onClick={onToggleSound}>
                {state.soundEnabled ? '🔊 ON' : '🔇 OFF'}
              </button>
            </div>
            <div className="setting-row">
              <span>劇画エフェクト軽減モード</span>
              <button type="button" className="toggle-btn" onClick={onToggleReducedFx}>
                {state.reducedFx ? 'ON（控えめ）' : 'OFF（脳汁全開）'}
              </button>
            </div>

            <hr className="dialog-divider" />

            <div className="save-tools">
              <h3>セーブデータの書き出し・読み込み</h3>
              <div className="save-btn-row">
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => {
                    const data = onExportSave();
                    navigator.clipboard?.writeText(data);
                    setImportText(data);
                    setStatusMsg('セーブデータをクリップボード＆下の欄にコピーしました！');
                  }}
                >
                  書き出し（コピー）
                </button>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => {
                    if (onImportSave(importText)) {
                      setStatusMsg('セーブデータを読み込みました！');
                    } else {
                      setStatusMsg('データ形式が正しくありません。');
                    }
                  }}
                >
                  読み込み
                </button>
              </div>
              <textarea
                className="save-textarea"
                rows={3}
                placeholder="ここに書き出したセーブ文字列を貼り付けて「読み込み」を押してください"
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
              />
              {statusMsg && <div className="status-msg">{statusMsg}</div>}
            </div>

            <hr className="dialog-divider" />

            <details className="hidden-debug-menu">
              <summary>🔧 隠しメニュー（検証・調整用）</summary>
              <div className="setting-row" style={{ marginTop: '8px' }}>
                <span>1セッションで割る卵の数</span>
                <div style={{ display: 'flex', gap: '6px' }}>
                  {[5, 10, 15].map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={`amt-btn ${(state.sessionTarget || 10) === n ? 'is-active' : ''}`}
                      onClick={() => onSetSessionTarget(n)}
                    >
                      {n}卵
                    </button>
                  ))}
                </div>
              </div>
            </details>

            <hr className="dialog-divider" />

            <div className="danger-zone">
              {!confirmReset ? (
                <button
                  type="button"
                  className="danger-btn"
                  onClick={() => setConfirmReset(true)}
                >
                  データを完全に初期化する
                </button>
              ) : (
                <div className="confirm-reset-row">
                  <span>本当によろしいですか？</span>
                  <button
                    type="button"
                    className="danger-btn"
                    onClick={() => {
                      onHardReset();
                      handleClose();
                    }}
                  >
                    はい、全削除する
                  </button>
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => setConfirmReset(false)}
                  >
                    キャンセル
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
};
