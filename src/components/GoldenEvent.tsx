import React from 'react';
import { GoldenEventState } from '../hooks/useGameEngine';

interface GoldenEventProps {
  event: GoldenEventState | null;
  onTrigger: () => void;
}

export const GoldenEvent: React.FC<GoldenEventProps> = ({ event, onTrigger }) => {
  if (!event) return null;

  const typed = event.bonusWord.slice(0, event.typedIndex);
  const remaining = event.bonusWord.slice(event.typedIndex);

  return (
    <button
      type="button"
      className="golden-babaa-btn"
      style={{ left: `${event.x}%`, top: `${event.y}%` }}
      onClick={onTrigger}
      title="クリックまたは表示された文字をタイプして黄金ボーナス発動！"
    >
      <img
        src="/assets/golden-babaa.png"
        alt="黄金ババア出現！"
        className="golden-babaa-img"
        draggable={false}
      />
      <div className="golden-word-badge">
        <span className="golden-typed">{typed}</span>
        <span className="golden-rem">{remaining}</span>
      </div>
    </button>
  );
};
