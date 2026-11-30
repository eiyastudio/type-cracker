import React from 'react';
import { CardDef } from '../data/cards';

interface TradingCardProps {
  card: CardDef;
  count?: number;
  locked?: boolean;
  size?: 'normal' | 'large';
}

export const TradingCard: React.FC<TradingCardProps> = ({
  card,
  count,
  locked = false,
  size = 'normal',
}) => {
  return (
    <div
      className={`tcg-card ${size === 'large' ? 'is-large' : ''} ${locked ? 'is-locked' : ''}`}
      style={{ '--card-accent': locked ? '#4b5563' : card.frameColor } as React.CSSProperties}
    >
      {/* Top Header: Rarity + Name */}
      <div className="tcg-header">
        <span className="tcg-rarity">{locked ? '?' : card.rarity}</span>
        <span className="tcg-name">{locked ? '？？？？？' : card.name}</span>
        {count && count > 0 && !locked && <span className="tcg-count">×{count}</span>}
      </div>

      {/* Center Artwork: Square image slightly cropped horizontally */}
      <div className="tcg-art-frame">
        {locked ? (
          <div className="tcg-art-locked">?</div>
        ) : (
          <img src={card.image} alt={card.name} className="tcg-art-img" draggable={false} />
        )}
      </div>

      {/* Bottom Footer: Stats & Flavor */}
      <div className="tcg-footer">
        <div className="tcg-stats-row">
          <span>ATK {locked ? '???' : card.atk}</span>
          <span>SPD {locked ? '???' : card.spd}</span>
          <span className="tcg-bonus-stat">生産 +{locked ? '?' : card.bonusPercent}%</span>
        </div>
        <div className="tcg-flavor">
          {locked ? '卵を割って手に入れよう！' : card.flavor}
        </div>
      </div>
    </div>
  );
};
