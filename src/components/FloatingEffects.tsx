import React from 'react';
import { FloatingText, SkyRainItem } from '../types/game';
import { GemSvg, GoldCoinSvg } from './GemIcon';

interface FloatingEffectsProps {
  items: FloatingText[];
  skyRain: SkyRainItem[];
  isFever: boolean;
  reducedFx: boolean;
  achievementToast: string | null;
}

export const FloatingEffects: React.FC<FloatingEffectsProps> = ({
  items,
  skyRain,
  isFever,
  reducedFx,
  achievementToast,
}) => {
  return (
    <>
      {isFever && !reducedFx && <div className="manga-speedlines" aria-hidden="true" />}

      {/* Background Sky Layer (behind all UI elements, NO rotation) */}
      <div className="sky-rain-layer" aria-hidden="true">
        {skyRain.map((item) => (
          <div
            key={item.id}
            className={`sky-rain-item ${item.kind === 'gem' ? 'is-gem' : 'is-coin'}`}
            style={
              {
                left: `${item.x}%`,
                '--scale': item.scale,
                animationDuration: `${item.duration}s`,
              } as React.CSSProperties
            }
          >
            {item.kind === 'gem' ? (
              <GemSvg
                color={item.color ?? '#3b82f6'}
                highlightColor={item.highlightColor ?? '#ffffff'}
                size={38}
              />
            ) : (
              <GoldCoinSvg size={26} />
            )}
          </div>
        ))}
      </div>

      <div className="floating-layer" aria-hidden="true">
        {items.map((item) => (
          <div
            key={item.id}
            className={`floating-text ${item.isBig ? 'is-big' : ''}`}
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
