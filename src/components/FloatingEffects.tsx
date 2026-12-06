import React from 'react';
import { FloatingText } from '../types/game';

interface FloatingEffectsProps {
  items: FloatingText[];
  isFever: boolean;
  reducedFx: boolean;
  achievementToast: string | null;
}

export const FloatingEffects: React.FC<FloatingEffectsProps> = ({
  items,
  isFever,
  reducedFx,
  achievementToast,
}) => {
  return (
    <>
      {isFever && !reducedFx && <div className="manga-speedlines" aria-hidden="true" />}

      <div className="floating-layer" aria-hidden="true">
        {items.map((item) => (
          <div
            key={item.id}
            className={`floating-text ${item.isBig ? 'is-big' : ''} ${item.variant ? `is-${item.variant}` : ''}`}
            style={{
              left: `${item.x}%`,
              top: `${item.y}%`,
              color: item.color,
            }}
          >
            <div>{item.text}</div>
            {item.subText && <div className="floating-sub">{item.subText}</div>}
          </div>
        ))}
      </div>

      {achievementToast && (
        <div className="achievement-toast" role="status" aria-live="polite">
          {achievementToast}
        </div>
      )}
    </>
  );
};
