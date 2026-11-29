import React, { useEffect, useRef, useState } from 'react';
import { ACHIEVEMENTS } from '../data/achievements';
import { RARE_SENBEI } from '../data/senbei';
import { formatNumber } from '../engine/format';
import { getSenbeiBonusMultiplier, getTotalPotentialPrestigeChips } from '../engine/gameMath';
import { GameState } from '../types/game';

export type ActiveModalType = 'achievements' | 'senbei' | 'stats' | 'prestige' | 'settings' | null;

interface ModalsProps {
  activeModal: ActiveModalType;
  onClose: () => void;
  state: GameState;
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

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (activeModal) {
      setStatusMsg('');
      setConfirmReset(false);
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
  const rareKinds = RARE_SENBEI.filter((s) => (state.rareSenbei?.[s.id] || 0) > 0).length;
  const senbeiBonusPct = Math.round((getSenbeiBonusMultiplier(state) - 1) * 100);

  return (
    <dialog
      ref={dialogRef}
      className="game-dialog"
      aria-labelledby="modal-title"
      onClose={handleClose}
    >
      <div className="dialog-header">
        <h1 id="modal-title" className="dialog-title">
          {activeModal === 'achievements' && `🏆 実績 (${state.achievements.length}/${ACHIEVEMENTS.length})`}
          {activeModal === 'senbei' && `🍘 レア煎餅図鑑 (${rareKinds}/${RARE_SENBEI.length})`}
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

        {activeModal === 'senbei' && (
          <>
            <p className="dialog-desc">
              タイピングするとババアから煎餅が生産され、たまにレア煎餅が出現します！
              レア煎餅を集めると全生産量アップ（現在ボーナス: <strong>+{senbeiBonusPct}%</strong> / 焼いた煎餅: <strong>{formatNumber(state.senbeiCount || 0)}枚</strong>）
            </p>
            <div className="achievements-grid">
              {RARE_SENBEI.map((s) => {
                const count = state.rareSenbei?.[s.id] || 0;
                const unlocked = count > 0;
                return (
                  <div key={s.id} className={`ach-card ${unlocked ? 'unlocked' : 'locked'}`}>
                    <div className="ach-icon">{unlocked ? s.emoji : '🍘'}</div>
                    <div className="ach-info">
                      <div className="ach-name">
                        {unlocked ? `${s.name} [${s.rarity}]` : `？？？ [${s.rarity}]`}
                        {unlocked && <span className="senbei-count-pill"> ×{count}</span>}
                      </div>
                      <div className="ach-desc">
                        {unlocked ? `${s.description} (初回+${s.bonusPercent}% / 重複+1%)` : 'タイピングでドロップ！'}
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
            <div className="stat-row"><span>現在の所持タイプ魂</span><strong>{formatNumber(state.cookies)}</strong></div>
            <div className="stat-row"><span>今回の周回で稼いだ合計</span><strong>{formatNumber(state.totalCookiesRun)}</strong></div>
            <div className="stat-row"><span>全期間トータルタイプ魂</span><strong>{formatNumber(state.totalCookiesAllTime)}</strong></div>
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
              累計タイプ魂が <strong>100万</strong> を超えると「転生」が可能になります。
              転生すると所持タイプ魂や施設はリセットされますが、<strong>「伝説のキートップ」</strong>を獲得し、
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
                : 'まだ転生できません（累計100万タイプ魂が必要）'}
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
