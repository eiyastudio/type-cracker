import React, { useState } from 'react';
import { UPGRADES } from '../data/upgrades';
import { BUILDINGS } from '../data/buildings';
import { formatNumber, formatPps } from '../engine/format';
import {
  getBuildingCost,
  getBuildingSinglePps,
  getGlobalMultiplier,
} from '../engine/gameMath';
import { ActiveBuff, GameState } from '../types/game';

interface RightPanelProps {
  state: GameState;
  buffs: ActiveBuff[];
  onBuyBuilding: (id: string, amount: number) => void;
  onBuyUpgrade: (id: string) => void;
}

export const RightPanel: React.FC<RightPanelProps> = ({
  state,
  buffs,
  onBuyBuilding,
  onBuyUpgrade,
}) => {
  const [buyAmount, setBuyAmount] = useState<1 | 10 | 100>(1);

  const availableUpgrades = UPGRADES.filter(
    (u) => !state.upgrades.includes(u.id) && u.unlockCondition(state)
  ).sort((a, b) => a.cost - b.cost);

  const globalMult = getGlobalMultiplier(state, buffs);

  return (
    <aside className="right-panel">
      <div className="store-header">
        <h2>ババア商店 & 稼働中の仲間</h2>
      </div>

      <section className="upgrades-section" aria-label="アップグレード">
        <div className="section-label">
          アップグレード ({state.upgrades.length}/{UPGRADES.length})
        </div>
        {availableUpgrades.length === 0 ? (
          <div className="upgrades-empty">
            タイピングや施設購入で新アイテムが解禁されるぞ！
          </div>
        ) : (
          <div className="upgrades-grid">
            {availableUpgrades.map((u) => {
              const canAfford = state.cookies >= u.cost;
              return (
                <button
                  key={u.id}
                  type="button"
                  disabled={!canAfford}
                  className={`upgrade-tile ${canAfford ? 'can-afford' : 'locked'}`}
                  onClick={() => onBuyUpgrade(u.id)}
                  title={`${u.name}\n価格: ${formatNumber(u.cost)}\n${u.description}\n${u.flavor}`}
                >
                  <span className="upgrade-icon">{u.icon}</span>
                  <span className="upgrade-cost">{formatNumber(u.cost)}</span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <div className="buy-amount-bar" role="group" aria-label="まとめ買い数">
        <span>購入数:</span>
        {([1, 10, 100] as const).map((amt) => (
          <button
            key={amt}
            type="button"
            className={`amt-btn ${buyAmount === amt ? 'is-active' : ''}`}
            onClick={() => setBuyAmount(amt)}
          >
            ×{amt}
          </button>
        ))}
      </div>

      <section className="buildings-list" aria-label="自動生産施設">
        {BUILDINGS.map((b) => {
          const owned = state.buildings[b.id] || 0;
          const cost = getBuildingCost(b.baseCost, owned, buyAmount);
          const canAfford = state.cookies >= cost;
          const singlePps = getBuildingSinglePps(b.id, state) * globalMult;
          const miniCount = Math.min(owned, 14);

          return (
            <button
              key={b.id}
              type="button"
              disabled={!canAfford}
              className={`building-card ${canAfford ? 'can-afford' : 'cannot-afford'}`}
              onClick={() => onBuyBuilding(b.id, buyAmount)}
              title={`${b.description}\n${b.mangaQuote}`}
            >
              <div className="building-top-row">
                <div className="building-avatar">
                  {b.image ? (
                    <img src={b.image} alt={b.name} className="building-img" />
                  ) : (
                    <span className="building-emoji">{b.emoji}</span>
                  )}
                </div>
                <div className="building-info">
                  <div className="building-name-row">
                    <span className="building-name">{b.name}</span>
                    <span className="building-owned">{owned}</span>
                  </div>
                  <div className="building-cost-row">
                    <span className={`building-cost ${canAfford ? 'ok' : 'ng'}`}>
                      🪙 {formatNumber(cost)}
                    </span>
                    <span className="building-pps">
                      +{formatPps(singlePps)}/s {owned > 0 && `(計 ${formatPps(singlePps * owned)}/s)`}
                    </span>
                  </div>
                </div>
              </div>

              {owned > 0 && (
                <div className="building-roster" aria-hidden="true">
                  {Array.from({ length: miniCount }).map((_, idx) =>
                    b.image ? (
                      <img key={idx} src={b.image} alt="" className="roster-mini-img" />
                    ) : (
                      <span key={idx} className="roster-mini-emoji">{b.emoji}</span>
                    )
                  )}
                  {owned > 14 && <span className="roster-more">+{owned - 14}</span>}
                </div>
              )}
            </button>
          );
        })}
      </section>
    </aside>
  );
};
