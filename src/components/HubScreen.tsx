import React from 'react';
import { EQUIPMENT_RARITY_META } from '../data/equipment';
import { formatNumber, formatPps } from '../engine/format';
import { PlayerBattleStats } from '../engine/gameMath';
import { SESSION_EGGS_TARGET } from '../hooks/useGameEngine';
import { ActiveBuff, EquipmentSlot, GameState } from '../types/game';
import { ActiveModalType } from './Modals';
import { RightPanel } from './RightPanel';

interface HubScreenProps {
  state: GameState;
  buffs: ActiveBuff[];
  totalPps: number;
  battleStats: PlayerBattleStats;
  onStartBattle: () => void;
  onOpenModal: (modal: ActiveModalType) => void;
  onBuyBuilding: (id: string, amount: number) => void;
  onBuyUpgrade: (id: string) => void;
}

export const HubScreen: React.FC<HubScreenProps> = ({
  state,
  buffs,
  totalPps,
  battleStats,
  onStartBattle,
  onOpenModal,
  onBuyBuilding,
  onBuyUpgrade,
}) => {
  const sessionGoal = state.sessionTarget || SESSION_EGGS_TARGET;
  const keyCount = state.keyCount || 0;

  return (
    <div className="game-layout-2col">
      <main className="hub-main">
        <div className="hub-hero-card">
          <div className="hub-kicker">🌌 宇宙神殿の待機拠点（アウトゲーム）</div>
          <h1 className="hub-title">出撃の準備を整えよう！</h1>
          <div className="hub-resources-row">
            <div className="hub-res-pill">
              <span>🪙 所持コイン</span>
              <strong>{formatNumber(state.cookies)}</strong>
            </div>
            <div className="hub-res-pill">
              <span>⚡ 自動生産</span>
              <strong>{formatPps(totalPps)}</strong>
            </div>
            <div className="hub-res-pill">
              <span>🗝️ 宝箱の鍵</span>
              <strong>{keyCount} 本</strong>
            </div>
            <div className="hub-res-pill">
              <span>🥚 撃破累計</span>
              <strong>{state.eggsHatched || 0} 個</strong>
            </div>
          </div>

          <div className="hub-cta-row">
            <button type="button" className="hub-start-btn" onClick={onStartBattle}>
              ⚔️ バトルへ出発！（目標 {sessionGoal}卵）
            </button>
            {keyCount > 0 && (
              <button
                type="button"
                className="hub-chest-btn"
                onClick={() => onOpenModal('chest')}
              >
                🧰 宝箱を開ける（鍵 {keyCount}本）
              </button>
            )}
          </div>
        </div>

        <div className="hub-loadout-grid">
          <section className="hub-panel">
            <div className="hub-panel-head">
              <h2>🃏 おともデッキ ({battleStats.equippedMinions.length}/5)</h2>
              <button type="button" className="hub-edit-btn" onClick={() => onOpenModal('cards')}>
                デッキ変更
              </button>
            </div>
            <div className="hub-deck-row">
              {Array.from({ length: 5 }).map((_, idx) => {
                const m = battleStats.equippedMinions[idx];
                if (!m) {
                  return (
                    <button
                      key={`hub-empty-${idx}`}
                      type="button"
                      className="minion-badge is-empty"
                      onClick={() => onOpenModal('cards')}
                    >
                      <span className="minion-empty-plus">＋</span>
                      <span className="minion-empty-label">空き</span>
                    </button>
                  );
                }
                return (
                  <button
                    key={m.card.id}
                    type="button"
                    className="minion-badge"
                    onClick={() => onOpenModal('cards')}
                    title={`${m.card.name} Lv.${m.level}`}
                  >
                    <img src={m.card.image} alt={m.card.name} />
                    <span className="minion-badge-tag">Lv.{m.level}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="hub-panel">
            <div className="hub-panel-head">
              <h2>⚔️ 装備（ギア）</h2>
              <button type="button" className="hub-edit-btn" onClick={() => onOpenModal('gear')}>
                装備・分解
              </button>
            </div>
            <div className="hub-gear-stats">
              <span>❤️HP {battleStats.maxHp}</span>
              <span>⚔️攻撃 {battleStats.atk}</span>
              <span>🛡️防御 {battleStats.def}</span>
              <span>⚡速度 {battleStats.spd}</span>
            </div>
            <div className="hub-gear-slots">
              {(['weapon', 'armor', 'charm'] as EquipmentSlot[]).map((slot) => {
                const item = battleStats.equippedGear[slot];
                const label = slot === 'weapon' ? '武器' : slot === 'armor' ? '防具' : 'お守り';
                return (
                  <button
                    key={slot}
                    type="button"
                    className="hub-gear-slot-btn"
                    style={{
                      borderColor: item ? EQUIPMENT_RARITY_META[item.rarity].color : undefined,
                    }}
                    onClick={() => onOpenModal('gear')}
                  >
                    <small>{label}</small>
                    <strong>{item ? `${item.icon} ${item.name}` : '未装備'}</strong>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </main>

      <RightPanel
        state={state}
        buffs={buffs}
        onBuyBuilding={onBuyBuilding}
        onBuyUpgrade={onBuyUpgrade}
      />
    </div>
  );
};
