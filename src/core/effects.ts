import { soundEngine } from '../engine/audio';
import { GameState } from '../types/game';
import { AppCommand } from './commands';
import { SAVE_KEY } from './state';

export type SoundEffectKind = 'type' | 'wordComplete' | 'miss' | 'buy' | 'golden' | 'achievement';

export type AppEffect =
  | {
      type: 'PLAY_SOUND';
      sound: SoundEffectKind;
      combo?: number;
      isFever?: boolean;
    }
  | {
      type: 'SCHEDULE_COMMAND';
      delayMs: number;
      command: AppCommand;
      group?: 'turn' | 'fx';
    }
  | { type: 'CANCEL_TURN_TIMERS' }
  | { type: 'SAVE_GAME'; game: GameState }
  | { type: 'CLEAR_SAVE' };

let turnTimers: number[] = [];

export function clearTurnTimers(): void {
  for (const tid of turnTimers) {
    window.clearTimeout(tid);
  }
  turnTimers = [];
}

export function executeEffects(
  effects: readonly AppEffect[],
  dispatch: (cmd: AppCommand) => void
): void {
  for (const eff of effects) {
    switch (eff.type) {
      case 'PLAY_SOUND': {
        if (eff.sound === 'type') soundEngine.playType(eff.combo ?? 0);
        else if (eff.sound === 'wordComplete') soundEngine.playWordComplete(Boolean(eff.isFever));
        else if (eff.sound === 'miss') soundEngine.playMiss();
        else if (eff.sound === 'buy') soundEngine.playBuy();
        else if (eff.sound === 'golden') soundEngine.playGolden();
        else if (eff.sound === 'achievement') soundEngine.playAchievement();
        break;
      }
      case 'CANCEL_TURN_TIMERS': {
        clearTurnTimers();
        break;
      }
      case 'SCHEDULE_COMMAND': {
        const tid = window.setTimeout(() => {
          dispatch(eff.command);
        }, eff.delayMs);
        if (eff.group === 'turn') {
          turnTimers.push(tid);
        }
        break;
      }
      case 'SAVE_GAME': {
        try {
          const toSave: GameState = { ...eff.game, lastSavedAt: Date.now() };
          localStorage.setItem(SAVE_KEY, JSON.stringify(toSave));
        } catch {
          // ignore storage quota errors
        }
        break;
      }
      case 'CLEAR_SAVE': {
        try {
          localStorage.removeItem(SAVE_KEY);
        } catch {
          // ignore
        }
        break;
      }
    }
  }
}
