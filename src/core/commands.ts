import { MinionTrait } from '../data/cards';
import { GameState, WordCategory } from '../types/game';

export interface AttackStepPayload {
  id: string;
  trait?: MinionTrait;
  dmg: number;
  isCrit: boolean;
  splash: number;
}

export type ClearFxKind =
  | { kind: 'floatingText'; id: number }
  | { kind: 'eggCoins'; ids: number[] }
  | { kind: 'shellShards'; ids: number[] }
  | { kind: 'skyRain'; ids: number[] }
  | { kind: 'missShake' }
  | { kind: 'cookiePulse' }
  | { kind: 'playerHitFlash' }
  | { kind: 'minionAttackFx' }
  | { kind: 'justHatched'; id: number }
  | { kind: 'achievementToast' };

export type AppCommand =
  | { type: 'TICK'; now: number }
  | { type: 'KEY_INPUT'; key: string; now: number }
  | { type: 'MANUAL_CLICK'; clientX?: number; clientY?: number; now: number }
  | { type: 'START_BATTLE'; now: number }
  | { type: 'RETURN_TO_HUB' }
  | { type: 'SELECT_EGG'; eggId: number }
  | { type: 'SKIP_WORD' }
  | { type: 'CHANGE_CATEGORY'; category: WordCategory }
  | { type: 'TOGGLE_EQUIP_MINION'; cardId: string }
  | { type: 'UPGRADE_MINION'; cardId: string }
  | { type: 'EQUIP_GEAR'; itemId: string }
  | { type: 'SALVAGE_GEAR'; itemId: string }
  | { type: 'BUY_BUILDING'; buildingId: string; amount: number }
  | { type: 'BUY_UPGRADE'; upgradeId: string }
  | { type: 'SET_SESSION_TARGET'; count: number }
  | { type: 'TRIGGER_GOLDEN'; now: number }
  | { type: 'ASCEND' }
  | { type: 'TOGGLE_SOUND' }
  | { type: 'TOGGLE_REDUCED_FX' }
  | { type: 'IMPORT_SAVE'; merged: GameState }
  | { type: 'HARD_RESET'; now: number }
  // Internal turn & scheduled commands
  | {
      type: 'ATTACK_STEP';
      stepIndex: number;
      steps: AttackStepPayload[];
      elapsedSec: number;
      timeLimitSec: number;
      excludeWordId?: string;
      now: number;
    }
  | { type: 'FINISH_ATTACK_SEQUENCE'; elapsedSec: number; timeLimitSec: number; excludeWordId?: string; now: number }
  | { type: 'ADVANCE_NEXT_WORD'; excludeWordId?: string; now: number }
  | { type: 'SPAWN_NEXT_WAVE'; remainingGoal: number; hatchedSoFar: number; excludeWordId?: string; now: number }
  | { type: 'FINISH_SESSION'; now: number }
  | { type: 'CLEAR_FX'; payload: ClearFxKind };
