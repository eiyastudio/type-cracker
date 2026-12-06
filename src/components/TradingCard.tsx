import React from 'react';
import { CardDef, getCardEffectiveStats } from '../data/cards';

interface TradingCardProps {
  card: CardDef;
  count?: number;
  level?: number;
  equipped?: boolean;
  locked?: boolean;
  size?: 'normal' | 'large';
}

export const TradingCard: React.FC<TradingCardProps> = ({
  card,
  count,
  level = 1,
  equipped = false,
  locked = false,
  size = 'normal',
}) => {
  const eff = getCardEffectiveStats(card, level);
  return (
    <div
      className={`tcg-card ${size === 'large' ? 'is-large' : ''} ${locked ? 'is-locked' : ''} ${equipped ? 'is-equipped' : ''} ${level >= 3 ? 'is-high-level' : ''}`}
      style={{ '--card-accent': locked ? '#4b5563' : card.frameColor } as React.CSSProperties}
    >
      {/* Top Header: Rarity + Name */}
      <div className="tcg-header">
        <span className="tcg-rarity">{locked ? '?' : card.rarity}</span>
        <span className="tcg-name">{locked ? '？？？？？' : card.name}</span>
        {!locked && <span className="tcg-level">Lv.{level}</span>}
        {count && count > 0 && !locked && <span className="tcg-count">×{count}</span>}
      </div>

      {/* Center Artwork: Square image slightly cropped horizontally */}
      <div className="tcg-art-frame">
        {locked ? (
          <div className="tcg-art-locked">?</div>
        ) : (
          <>
            <img src={card.image} alt={card.name} className="tcg-art-img" draggable={false} />
            <span className="tcg-trait-pill">{card.traitLabel}</span>
          </>
        )}
      </div>

      {/* Bottom Footer: Stats & Flavor */}
      <div className="tcg-footer">
        <div className="tcg-stats-row">
          <span>ATK {locked ? '???' : eff.atk}</span>
          <span>SPD {locked ? '???' : eff.spd}</span>
          <span className="tcg-bonus-stat">生産 +{locked ? '?' : eff.bonusPercent}%</span>
        </div>
        <div className="tcg-flavor">
          {locked ? '卵を割って手に入れよう！' : card.flavor}
        </div>
      </div>
    </div>
  );
};
