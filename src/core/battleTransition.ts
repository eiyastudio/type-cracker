import { ACHIEVEMENTS } from '../data/achievements';
import { EGG_RARITIES, EggRarityId } from '../data/eggs';
import { rollEquipmentItem } from '../data/equipment';
import { getSenbeiEvolution } from '../data/evolution';
import { rollRandomGem } from '../data/gems';
import { formatNumber } from '../engine/format';
import {
  getComboMultiplier,
  getEffectiveClickPower,
  getPlayerBattleStats,
  getTotalPps,
  spawnEggHorde,
} from '../engine/gameMath';
import { TypingSession } from '../engine/romaji';
import { ActiveBuff, EquipmentItem, HordeEgg } from '../types/game';
import { AppCommand, AttackStepPayload } from './commands';
import { AppEffect } from './effects';
import {
  appendEggCoins,
  appendFloatingText,
  appendShellShards,
  appendSkyRain,
  setHatchedFx,
} from './fxHelpers';
import {
  AppSnapshot,
  createEmptyTracker,
  IS_LOCALHOST,
  pickRandomWord,
  SESSION_EGGS_TARGET,
} from './state';

const MANGA_SFX_WORDS = ['バキッ！', 'ドゴォ！', 'オラァ！', 'ズバァ！', 'ゴゴゴ！', 'ギョエ！', 'ブワッ！'];

function applyDamageToHordePure(
  snap: AppSnapshot,
  effects: AppEffect[],
  rawDamage: number,
  isCrit: boolean,
  splashPct: number,
  traitTag: string | undefined,
  opts?: { isTap?: boolean; suppressWaveAdvance?: boolean },
  now = Date.now()
): { snap: AppSnapshot; remainingCount: number; sessionEnded: boolean } {
  const curHorde = snap.battle.hordeEggs;
  const living = curHorde.filter((e) => !e.isShattered);
  if (living.length === 0) {
    return { snap, remainingCount: 0, sessionEnded: snap.battle.sessionEnding };
  }

  const target = living.find((e) => e.id === snap.battle.selectedEggId) ?? living[0];
  const stats = getPlayerBattleStats(snap.game);
  const pps = getTotalPps(snap.game, snap.battle.buffs);

  const hasMatchingMinion = stats.equippedMinions.some((m) => m.card.trait === target.weakness);
  const weaknessMult =
    !opts?.isTap &&
    target.weakness !== 'none' &&
    (hasMatchingMinion || traitTag === target.weakness)
      ? 1.55
      : 1.0;

  const effectiveDef = stats.equippedMinions.some((m) => m.card.trait === 'breaker')
    ? Math.floor(target.def * 0.4)
    : target.def;
  const targetDmg = opts?.isTap
    ? Math.max(2, Math.round(rawDamage))
    : Math.max(6, Math.round((rawDamage - effectiveDef) * weaknessMult * (isCrit ? 1.5 : 1.0)));

  const splashDmg = splashPct > 0 ? Math.max(3, Math.round(targetDmg * (splashPct / 100))) : 0;

  let nextSnap = snap;
  const shatteredEggs: HordeEgg[] = [];
  let totalBonusCoins = 0;
  let totalBonusCookies = 0;
  let totalKeys = 0;
  const droppedGems: string[] = [];
  const bossDrops: EquipmentItem[] = [];
  let nextTracker = { ...snap.battle.sessionTracker };
  let hatchedSoFar = snap.game.eggsHatched || 0;

  const updatedHorde = curHorde.map((egg) => {
    if (egg.isShattered) return egg;
    const dmg = egg.id === target.id ? targetDmg : splashDmg;
    if (dmg <= 0) return egg;
    const nextHp = egg.hp - dmg;
    if (nextHp > 0) return { ...egg, hp: nextHp };

    hatchedSoFar += 1;
    const shatteredRect =
      typeof document !== 'undefined'
        ? document.querySelector(`[data-egg-id="${egg.id}"] .horde-egg-visual`)?.getBoundingClientRect()
        : undefined;
    const originX = shatteredRect ? shatteredRect.left + shatteredRect.width / 2 : undefined;
    const originY = shatteredRect ? shatteredRect.top + shatteredRect.height / 2 : undefined;

    effects.push({ type: 'PLAY_SOUND', sound: 'golden' });
    const rarity = EGG_RARITIES[egg.rarity as EggRarityId] ?? EGG_RARITIES.normal;
    const gotKey = Math.random() < rarity.keyChance;
    const gemHatchChance = Math.min(0.85, 0.2 * rarity.gemRateMultiplier);
    const hatchedGem = !gotKey && Math.random() < gemHatchChance ? rollRandomGem() : null;
    const prizeType: 'coin' | 'gem' | 'key' = gotKey ? 'key' : hatchedGem ? 'gem' : 'coin';

    const baseCoins = (60 + hatchedSoFar * 35) * rarity.coinMultiplier;
    const bonusCoins = prizeType === 'gem' && hatchedGem ? baseCoins + hatchedGem.coinValue : baseCoins;
    const bonusCookies =
      Math.max(500, pps * (prizeType === 'gem' ? 60 : 25)) * rarity.coinMultiplier;

    nextSnap = appendShellShards(nextSnap, effects, originX, originY);
    nextSnap = appendEggCoins(nextSnap, effects, prizeType === 'coin' ? 20 : 12, 20, originX, originY);
    nextSnap = appendSkyRain(nextSnap, effects, 'coin', 12);

    const rewardText =
      prizeType === 'key'
        ? `🗝️ 宝箱の鍵ゲット！ + 🪙 ${formatNumber(bonusCookies)}金貨！`
        : prizeType === 'gem' && hatchedGem
          ? `💎 3D宝石「${hatchedGem.name}」出現！ + 🪙 ${formatNumber(bonusCookies)}金貨！`
          : `👵 ババアコイン出現！文字を打つかクリックで発動！`;

    if (prizeType === 'coin') {
      const bonusWords = ['BABAA', 'FEVER', 'LUCKY', 'BAKURETSU', 'ONIGIRI', 'GOGOGO'];
      const bonusWord = bonusWords[Math.floor(Math.random() * bonusWords.length)];
      nextSnap = {
        ...nextSnap,
        battle: {
          ...nextSnap.battle,
          goldenEvent: {
            id: now,
            x: 24 + Math.random() * 24,
            y: 34 + Math.random() * 18,
            bonusWord,
            typedIndex: 0,
            expiresAt: now + 14000,
          },
        },
      };
    }

    nextSnap = setHatchedFx(
      nextSnap,
      effects,
      { prizeType, gemColor: hatchedGem?.color, bonusCoins, gotKey, rewardText, originX, originY },
      prizeType === 'coin' ? 1600 : 2200
    );

    const fxX = originX && typeof window !== 'undefined' ? (originX / window.innerWidth) * 100 : 45;
    const fxY =
      originY && typeof window !== 'undefined'
        ? Math.max(12, (originY / window.innerHeight) * 100 - 10)
        : 24;
    nextSnap = appendFloatingText(
      nextSnap,
      effects,
      prizeType === 'key'
        ? '🥚💥 大当たり！🗝️鍵出現！！'
        : prizeType === 'gem'
          ? '🥚💥 3D宝石が輝き出した！！'
          : '🥚💥 ババアコイン出現！！',
      fxX,
      fxY,
      prizeType === 'gem' ? hatchedGem?.color ?? '#38bdf8' : '#ffd43b',
      true,
      rewardText
    );

    const hatchBuff: ActiveBuff = {
      id: `hatch_${now}_${hatchedSoFar}`,
      name: prizeType === 'gem' ? `💎 ${hatchedGem?.name ?? '宝石'}の輝き` : `🥚 ${rarity.name}の祝福`,
      description: prizeType === 'gem' ? '20秒間 全生産量 ×5！' : '12秒間 全生産量 ×3！',
      type: 'pps_mult',
      multiplier: prizeType === 'gem' ? 5 : 3,
      remainingMs: prizeType === 'gem' ? 20000 : 12000,
      totalMs: prizeType === 'gem' ? 20000 : 12000,
    };
    nextSnap = {
      ...nextSnap,
      battle: { ...nextSnap.battle, buffs: [...nextSnap.battle.buffs, hatchBuff] },
    };

    const sizeMult = egg.size === 'boss' ? 1.8 : egg.size === 'small' ? 0.7 : 1.0;
    const coinBonusMult = 1 + stats.coinBonusPct / 100;
    const cCoins = Math.round(bonusCoins * sizeMult * coinBonusMult);
    const cCookies = Math.round(bonusCookies * sizeMult * coinBonusMult);

    totalBonusCoins += cCoins;
    totalBonusCookies += cCookies;
    if (gotKey) totalKeys += 1;
    if (hatchedGem) droppedGems.push(hatchedGem.id);
    if (egg.size === 'boss' && Math.random() < 0.55) {
      bossDrops.push(rollEquipmentItem(1.4));
    }

    nextTracker.eggsHatched += 1;
    nextTracker.coinsEarned += cCookies + cCoins;
    if (gotKey) nextTracker.keysEarned += 1;
    if (hatchedGem) nextTracker.gemsEarned += 1;

    const shatteredEgg: HordeEgg = {
      ...egg,
      hp: 0,
      isLunging: false,
      isShattered: true,
      hatchedPrize: {
        prizeType,
        gemColor: hatchedGem?.color,
        rewardText: gotKey ? '🗝️ 鍵ゲット!' : hatchedGem ? '💎 宝石出現!' : '🪙 金貨大量!',
      },
    };
    shatteredEggs.push(shatteredEgg);
    return shatteredEgg;
  });

  const eggRect =
    typeof document !== 'undefined'
      ? document.querySelector(`[data-egg-id="${target.id}"] .horde-egg-visual`)?.getBoundingClientRect()
      : undefined;
  const hitX =
    eggRect && typeof window !== 'undefined'
      ? ((eggRect.left + eggRect.width * 0.5) / window.innerWidth) * 100
      : 38;
  const hitY =
    eggRect && typeof window !== 'undefined'
      ? ((eggRect.top + eggRect.height * 0.18) / window.innerHeight) * 100
      : 32;

  nextSnap = appendFloatingText(
    nextSnap,
    effects,
    opts?.isTap
      ? `-${formatNumber(targetDmg)}`
      : `${isCrit ? '⚡' : ''}${formatNumber(targetDmg)}${isCrit ? '!' : ''}`,
    hitX + (Math.random() - 0.5) * 3,
    hitY,
    opts?.isTap ? '#bae6fd' : isCrit ? '#fde047' : weaknessMult > 1 ? '#38bdf8' : '#f8fafc',
    !opts?.isTap,
    !opts?.isTap && weaknessMult > 1 ? '弱点!' : undefined,
    opts?.isTap ? undefined : isCrit ? 'crit' : 'damage'
  );

  const remainingLiving = updatedHorde.filter((e) => !e.isShattered);
  const nextSelected =
    remainingLiving.length > 0 && !remainingLiving.some((e) => e.id === nextSnap.battle.selectedEggId)
      ? remainingLiving[0].id
      : nextSnap.battle.selectedEggId;

  nextSnap = {
    ...nextSnap,
    battle: {
      ...nextSnap.battle,
      hordeEggs: updatedHorde,
      selectedEggId: nextSelected,
      sessionTracker: nextTracker,
      sessionEggsDone: nextTracker.eggsHatched,
    },
  };

  if (shatteredEggs.length === 0) {
    return { snap: nextSnap, remainingCount: remainingLiving.length, sessionEnded: false };
  }

  const nextGems = { ...(nextSnap.game.collectedGems || {}) };
  for (const gid of droppedGems) {
    nextGems[gid] = (nextGems[gid] || 0) + 1;
  }
  const nextInv =
    bossDrops.length > 0
      ? [...bossDrops, ...(nextSnap.game.equipmentInventory || [])].slice(0, 40)
      : nextSnap.game.equipmentInventory || [];

  nextSnap = {
    ...nextSnap,
    game: {
      ...nextSnap.game,
      cookies: nextSnap.game.cookies + totalBonusCookies,
      totalCookiesRun: nextSnap.game.totalCookiesRun + totalBonusCookies,
      totalCookiesAllTime: nextSnap.game.totalCookiesAllTime + totalBonusCookies,
      coinCount: (nextSnap.game.coinCount || 0) + totalBonusCoins,
      keyCount: (nextSnap.game.keyCount || 0) + totalKeys,
      collectedGems: nextGems,
      eggsHatched: (nextSnap.game.eggsHatched || 0) + shatteredEggs.length,
      equipmentInventory: nextInv,
    },
  };

  if (bossDrops.length > 0) {
    nextSnap = appendFloatingText(
      nextSnap,
      effects,
      `🎁 ボス卵から装備「${bossDrops[0].name}」!`,
      50,
      22,
      '#f97316',
      true
    );
  }

  const sessionGoal = nextSnap.game.sessionTarget || SESSION_EGGS_TARGET;
  if (!nextSnap.battle.sessionEnding && nextTracker.eggsHatched >= sessionGoal) {
    nextSnap = appendSkyRain(nextSnap, effects, 'coin', 24);
    nextSnap = {
      ...nextSnap,
      battle: { ...nextSnap.battle, sessionEnding: true, isVictoryLinger: true },
    };
    effects.push({
      type: 'SCHEDULE_COMMAND',
      delayMs: 2800,
      command: { type: 'FINISH_SESSION', now: now + 2800 },
      group: 'turn',
    });
    return { snap: nextSnap, remainingCount: remainingLiving.length, sessionEnded: true };
  }

  if (remainingLiving.length === 0 && !opts?.suppressWaveAdvance) {
    const remainingGoal = Math.max(1, sessionGoal - nextTracker.eggsHatched);
    effects.push({
      type: 'SCHEDULE_COMMAND',
      delayMs: 1100,
      command: {
        type: 'SPAWN_NEXT_WAVE',
        remainingGoal,
        hatchedSoFar,
        excludeWordId: nextSnap.battle.currentWord.id,
        now: now + 1100,
      },
      group: 'turn',
    });
  }

  return { snap: nextSnap, remainingCount: remainingLiving.length, sessionEnded: false };
}

function beginAttackTurn(
  snap: AppSnapshot,
  effects: AppEffect[],
  elapsedSec: number,
  timeLimitSec: number,
  noMiss: boolean,
  combo: number,
  excludeWordId: string | undefined,
  now: number
): AppSnapshot {
  const stats = getPlayerBattleStats(snap.game);
  const speedMult = Math.max(0.85, Math.min(2.0, 2.15 - elapsedSec * 0.22));
  const comboMultBonus = Math.min(2.2, 1 + combo * 0.015);
  const isCrit = noMiss || Math.random() * 100 < stats.critChance;
  const playerDmg = Math.round(stats.atk * speedMult * comboMultBonus);

  const steps: AttackStepPayload[] = [
    { id: 'player_weapon', dmg: playerDmg, isCrit, splash: stats.splashPct },
    ...stats.equippedMinions.map((m) => ({
      id: m.card.id,
      trait: m.card.trait,
      dmg: Math.max(18, Math.round(m.atk * 0.14 * speedMult)),
      isCrit: false,
      splash: m.card.trait === 'aoe' ? 50 : 0,
    })),
  ];

  effects.push({ type: 'CANCEL_TURN_TIMERS' });
  const nextSnap: AppSnapshot = {
    ...snap,
    battle: { ...snap.battle, turnPhase: 'attacking' },
  };

  return executeAttackStep(nextSnap, effects, 0, steps, elapsedSec, timeLimitSec, excludeWordId, now);
}

function executeAttackStep(
  snap: AppSnapshot,
  effects: AppEffect[],
  stepIndex: number,
  steps: AttackStepPayload[],
  elapsedSec: number,
  timeLimitSec: number,
  excludeWordId: string | undefined,
  now: number
): AppSnapshot {
  if (snap.battle.sessionEnding || snap.battle.gamePhase !== 'battle') return snap;
  const living = snap.battle.hordeEggs.filter((e) => !e.isShattered);
  if (stepIndex >= steps.length || living.length === 0) {
    return finishAttackSequencePure(snap, effects, elapsedSec, timeLimitSec, excludeWordId, now);
  }

  const step = steps[stepIndex];
  const targetEgg = living.find((e) => e.id === snap.battle.selectedEggId) ?? living[0];

  const mRect =
    typeof document !== 'undefined'
      ? document.querySelector(`[data-minion-id="${step.id}"]`)?.getBoundingClientRect()
      : undefined;
  const eRect =
    typeof document !== 'undefined' && targetEgg
      ? document.querySelector(`[data-egg-id="${targetEgg.id}"] .horde-egg-visual`)?.getBoundingClientRect()
      : undefined;
  const dashDx = mRect && eRect ? eRect.left + eRect.width / 2 - (mRect.left + mRect.width / 2) : 0;
  const dashDy = mRect && eRect ? eRect.top + eRect.height / 2 - (mRect.top + mRect.height / 2) : -140;

  let nextSnap: AppSnapshot = {
    ...snap,
    fx: {
      ...snap.fx,
      minionPulseId: step.id,
      minionAttackFx: targetEgg
        ? {
            id: now + stepIndex,
            cardId: step.id,
            trait: step.trait ?? 'rapid',
            targetEggId: targetEgg.id,
            dashDx,
            dashDy,
          }
        : null,
    },
  };

  effects.push({
    type: 'SCHEDULE_COMMAND',
    delayMs: 340,
    command: { type: 'CLEAR_FX', payload: { kind: 'minionAttackFx' } },
    group: 'turn',
  });

  const dmgRes = applyDamageToHordePure(
    nextSnap,
    effects,
    step.dmg,
    step.isCrit,
    step.splash,
    step.trait,
    { suppressWaveAdvance: true },
    now
  );
  nextSnap = dmgRes.snap;

  if (dmgRes.sessionEnded || dmgRes.remainingCount === 0) {
    effects.push({
      type: 'SCHEDULE_COMMAND',
      delayMs: 360,
      command: {
        type: 'FINISH_ATTACK_SEQUENCE',
        elapsedSec,
        timeLimitSec,
        excludeWordId,
        now: now + 360,
      },
      group: 'turn',
    });
    return nextSnap;
  }

  effects.push({
    type: 'SCHEDULE_COMMAND',
    delayMs: 360,
    command: {
      type: 'ATTACK_STEP',
      stepIndex: stepIndex + 1,
      steps,
      elapsedSec,
      timeLimitSec,
      excludeWordId,
      now: now + 360,
    },
    group: 'turn',
  });
  return nextSnap;
}

function finishAttackSequencePure(
  snap: AppSnapshot,
  effects: AppEffect[],
  elapsedSec: number,
  timeLimitSec: number,
  excludeWordId: string | undefined,
  now: number
): AppSnapshot {
  if (snap.battle.sessionEnding || snap.battle.gamePhase !== 'battle') return snap;
  const living = snap.battle.hordeEggs.filter((e) => !e.isShattered);

  if (living.length === 0) {
    const sessionGoal = snap.game.sessionTarget || SESSION_EGGS_TARGET;
    const remainingGoal = Math.max(1, sessionGoal - snap.battle.sessionTracker.eggsHatched);
    effects.push({
      type: 'SCHEDULE_COMMAND',
      delayMs: 1100,
      command: {
        type: 'SPAWN_NEXT_WAVE',
        remainingGoal,
        hatchedSoFar: snap.game.eggsHatched || 0,
        excludeWordId,
        now: now + 1100,
      },
      group: 'turn',
    });
    return snap;
  }

  if (elapsedSec > timeLimitSec) {
    let totalIncoming = 0;
    const nextLungeUntil = { ...snap.battle.eggLungeUntil };
    const lungingHorde = snap.battle.hordeEggs.map((egg) => {
      if (egg.isShattered) return egg;
      totalIncoming += egg.atk;
      nextLungeUntil[egg.id] = now + 420;
      return { ...egg, isLunging: true };
    });

    const curStats = getPlayerBattleStats(snap.game);
    const netEnemyDmg = Math.max(1, totalIncoming - curStats.def);
    let nextHp = (snap.game.playerHp ?? curStats.maxHp) - netEnemyDmg;
    let nextCombo = snap.game.currentCombo;
    if (nextHp <= 0) {
      nextHp = curStats.maxHp;
      nextCombo = 0;
    }

    const playerRect =
      typeof document !== 'undefined'
        ? document.querySelector('.player-hp-box')?.getBoundingClientRect()
        : undefined;
    const px =
      playerRect && typeof window !== 'undefined'
        ? ((playerRect.left + playerRect.width * 0.5) / window.innerWidth) * 100
        : 34;
    const py =
      playerRect && typeof window !== 'undefined'
        ? ((playerRect.top - 6) / window.innerHeight) * 100
        : 61;

    let nextSnap: AppSnapshot = {
      ...snap,
      game: {
        ...snap.game,
        playerHp: Math.min(curStats.maxHp, nextHp),
        currentCombo: nextCombo,
      },
      battle: {
        ...snap.battle,
        turnPhase: 'enemy_turn',
        hordeEggs: lungingHorde,
        eggLungeUntil: nextLungeUntil,
      },
      fx: { ...snap.fx, playerHitFlash: true },
    };

    nextSnap = appendFloatingText(
      nextSnap,
      effects,
      `💥 -${formatNumber(netEnemyDmg)}`,
      px,
      py,
      '#fb7185',
      true,
      undefined,
      'enemy-hit'
    );

    effects.push({
      type: 'SCHEDULE_COMMAND',
      delayMs: 260,
      command: { type: 'CLEAR_FX', payload: { kind: 'playerHitFlash' } },
      group: 'fx',
    });
    effects.push({
      type: 'SCHEDULE_COMMAND',
      delayMs: 560,
      command: { type: 'ADVANCE_NEXT_WORD', excludeWordId, now: now + 560 },
      group: 'turn',
    });
    return nextSnap;
  }

  let nextSnap = appendFloatingText(
    snap,
    effects,
    '⚡ 爆速回避！敵は動けない！',
    50,
    20,
    '#38bdf8',
    true
  );
  effects.push({
    type: 'SCHEDULE_COMMAND',
    delayMs: 320,
    command: { type: 'ADVANCE_NEXT_WORD', excludeWordId, now: now + 320 },
    group: 'turn',
  });
  return nextSnap;
}

export function transitionBattle(
  snap: AppSnapshot,
  cmd: AppCommand
): { state: AppSnapshot; effects: AppEffect[] } | null {
  const effects: AppEffect[] = [];

  switch (cmd.type) {
    case 'TICK': {
      const now = cmd.now;
      const keyTimestamps = snap.battle.keyTimestamps.filter((t) => now - t <= 2000);
      const kps = keyTimestamps.length / 2;
      const haloOpacity =
        snap.battle.lastActiveTypeAt === 0 || now - snap.battle.lastActiveTypeAt > 2200
          ? Math.max(0, snap.battle.haloOpacity - 0.035)
          : snap.battle.haloOpacity;

      const buffs = snap.battle.buffs
        .map((b) => ({ ...b, remainingMs: b.remainingMs - 100 }))
        .filter((b) => b.remainingMs > 0);

      const goldenEvent =
        snap.battle.goldenEvent && now > snap.battle.goldenEvent.expiresAt
          ? null
          : snap.battle.goldenEvent;

      const hordeEggs =
        snap.battle.gamePhase === 'battle' && snap.battle.hordeEggs.some((e) => e.isLunging)
          ? snap.battle.hordeEggs.map((egg) =>
              egg.isLunging && (snap.battle.eggLungeUntil[egg.id] || 0) <= now
                ? { ...egg, isLunging: false }
                : egg
            )
          : snap.battle.hordeEggs;

      const pps = getTotalPps(snap.game, buffs);
      const gained = pps * 0.1;
      const nextGame = {
        ...snap.game,
        cookies: snap.game.cookies + gained,
        totalCookiesRun: snap.game.totalCookiesRun + gained,
        totalCookiesAllTime: snap.game.totalCookiesAllTime + gained,
        maxKps: Math.max(snap.game.maxKps, kps),
      };

      const newlyUnlocked: string[] = [];
      for (const ach of ACHIEVEMENTS) {
        if (!nextGame.achievements.includes(ach.id) && ach.condition(nextGame)) {
          newlyUnlocked.push(ach.id);
        }
      }

      let toast = snap.fx.achievementToast;
      if (newlyUnlocked.length > 0) {
        nextGame.achievements = [...nextGame.achievements, ...newlyUnlocked];
        const firstAch = ACHIEVEMENTS.find((a) => a.id === newlyUnlocked[0]);
        if (firstAch) {
          effects.push({ type: 'PLAY_SOUND', sound: 'achievement' });
          toast = `${firstAch.icon} 実績解除: ${firstAch.name}`;
          effects.push({
            type: 'SCHEDULE_COMMAND',
            delayMs: 3500,
            command: { type: 'CLEAR_FX', payload: { kind: 'achievementToast' } },
            group: 'fx',
          });
        }
      }

      return {
        state: {
          ...snap,
          game: nextGame,
          battle: {
            ...snap.battle,
            keyTimestamps,
            currentKps: kps,
            haloOpacity,
            buffs,
            goldenEvent,
            hordeEggs,
          },
          fx: { ...snap.fx, achievementToast: toast },
        },
        effects,
      };
    }

    case 'START_BATTLE': {
      effects.push({ type: 'CANCEL_TURN_TIMERS' });
      const nextGoal = snap.game.sessionTarget || SESSION_EGGS_TARGET;
      const nextWave = spawnEggHorde(nextGoal, snap.game.eggsHatched || 0);
      const stats = getPlayerBattleStats(snap.game);
      return {
        state: {
          ...snap,
          game: { ...snap.game, playerHp: stats.maxHp },
          battle: {
            ...snap.battle,
            gamePhase: 'battle',
            turnPhase: 'typing',
            hordeEggs: nextWave,
            selectedEggId: nextWave[0]?.id ?? 0,
            sessionEggsDone: 0,
            sessionSummary: null,
            isVictoryLinger: false,
            sessionEnding: false,
            sessionTracker: createEmptyTracker(),
            wordStartTime: cmd.now,
          },
        },
        effects,
      };
    }

    case 'RETURN_TO_HUB': {
      effects.push({ type: 'CANCEL_TURN_TIMERS' });
      return {
        state: {
          ...snap,
          battle: {
            ...snap.battle,
            gamePhase: 'hub',
            turnPhase: 'typing',
            isVictoryLinger: false,
            sessionEnding: false,
            sessionSummary: null,
          },
        },
        effects,
      };
    }

    case 'SELECT_EGG': {
      return {
        state: { ...snap, battle: { ...snap.battle, selectedEggId: cmd.eggId } },
        effects,
      };
    }

    case 'SKIP_WORD': {
      const nextWord = pickRandomWord(snap.game.selectedCategory, snap.battle.currentWord.id);
      return {
        state: {
          ...snap,
          battle: {
            ...snap.battle,
            currentWord: nextWord,
            typingSession: new TypingSession(nextWord.reading, nextWord.isEnglish),
            typingRevision: snap.battle.typingRevision + 1,
            wordStartTime: Date.now(),
          },
        },
        effects,
      };
    }

    case 'CHANGE_CATEGORY': {
      const nextWord = pickRandomWord(cmd.category);
      return {
        state: {
          ...snap,
          game: { ...snap.game, selectedCategory: cmd.category },
          battle: {
            ...snap.battle,
            currentWord: nextWord,
            typingSession: new TypingSession(nextWord.reading, nextWord.isEnglish),
            typingRevision: snap.battle.typingRevision + 1,
            wordStartTime: Date.now(),
          },
        },
        effects,
      };
    }

    case 'TRIGGER_GOLDEN': {
      effects.push({ type: 'PLAY_SOUND', sound: 'golden' });
      const roll = Math.random();
      const pps = getTotalPps(snap.game, snap.battle.buffs);
      let nextSnap: AppSnapshot = {
        ...snap,
        game: { ...snap.game, goldenClicked: snap.game.goldenClicked + 1 },
        battle: { ...snap.battle, goldenEvent: null },
      };

      if (roll < 0.42) {
        const buff: ActiveBuff = {
          id: `frenzy_${cmd.now}`,
          name: 'ババア狂乱 (FRENZY)',
          description: '30秒間 全生産量 ×7！',
          type: 'pps_mult',
          multiplier: 7,
          remainingMs: 30000,
          totalMs: 30000,
        };
        nextSnap = {
          ...nextSnap,
          battle: { ...nextSnap.battle, buffs: [...nextSnap.battle.buffs, buff] },
        };
        nextSnap = appendFloatingText(
          nextSnap,
          effects,
          '🌟 FRENZY ×7!!',
          50,
          35,
          '#ffd700',
          true,
          '30秒間 全生産量7倍！'
        );
      } else if (roll < 0.78) {
        const buff: ActiveBuff = {
          id: `type_frenzy_${cmd.now}`,
          name: '神速タイプフィーバー',
          description: '15秒間 1打鍵 ×77！',
          type: 'click_mult',
          multiplier: 77,
          remainingMs: 15000,
          totalMs: 15000,
        };
        nextSnap = {
          ...nextSnap,
          battle: { ...nextSnap.battle, buffs: [...nextSnap.battle.buffs, buff] },
        };
        nextSnap = appendFloatingText(
          nextSnap,
          effects,
          '⚡ TYPE FEVER ×77!!',
          50,
          35,
          '#ff4d6d',
          true,
          '15秒間 打鍵力77倍！'
        );
      } else {
        const instant = Math.max(500, pps * 120, nextSnap.game.cookies * 0.15);
        nextSnap = {
          ...nextSnap,
          game: {
            ...nextSnap.game,
            cookies: nextSnap.game.cookies + instant,
            totalCookiesRun: nextSnap.game.totalCookiesRun + instant,
            totalCookiesAllTime: nextSnap.game.totalCookiesAllTime + instant,
          },
        };
        nextSnap = appendFloatingText(
          nextSnap,
          effects,
          `💰 +${formatNumber(instant)}!!`,
          50,
          35,
          '#70e000',
          true,
          '黄金ババアのお年玉！'
        );
      }
      return { state: nextSnap, effects };
    }

    case 'MANUAL_CLICK': {
      if (
        !IS_LOCALHOST ||
        snap.battle.gamePhase !== 'battle' ||
        snap.battle.turnPhase !== 'typing' ||
        snap.battle.sessionEnding ||
        !snap.battle.hordeEggs.some((e) => !e.isShattered)
      ) {
        return { state: snap, effects };
      }

      const pps = getTotalPps(snap.game, snap.battle.buffs);
      const power = getEffectiveClickPower(snap.game, snap.battle.buffs, pps);
      const evoLevel = getSenbeiEvolution(snap.game.totalCookiesRun).current.level;
      const coinsEarned = 1 + (evoLevel - 1);
      const nextCombo = snap.game.currentCombo + 1;

      effects.push({ type: 'PLAY_SOUND', sound: 'type', combo: snap.game.currentCombo });

      const tr = { ...snap.battle.sessionTracker };
      if (tr.startTime === null) tr.startTime = cmd.now;
      tr.keystrokes += 5;
      tr.wordsDone += 1;
      tr.maxCombo = Math.max(tr.maxCombo, nextCombo);
      tr.coinsEarned += power + coinsEarned;

      let nextSnap: AppSnapshot = {
        ...snap,
        game: {
          ...snap.game,
          cookies: snap.game.cookies + power,
          totalCookiesRun: snap.game.totalCookiesRun + power,
          totalCookiesAllTime: snap.game.totalCookiesAllTime + power,
          coinCount: (snap.game.coinCount || 0) + coinsEarned,
          totalKeystrokes: snap.game.totalKeystrokes + 5,
          totalWordsCompleted: snap.game.totalWordsCompleted + 1,
          currentCombo: nextCombo,
          maxCombo: Math.max(snap.game.maxCombo, nextCombo),
        },
        battle: {
          ...snap.battle,
          keyTimestamps: [...snap.battle.keyTimestamps, cmd.now],
          lastActiveTypeAt: cmd.now,
          haloOpacity: Math.min(1, Math.max(0.55, snap.battle.haloOpacity + 0.15)),
          sessionTracker: tr,
        },
        fx: { ...snap.fx, cookiePulse: true },
      };

      effects.push({
        type: 'SCHEDULE_COMMAND',
        delayMs: 90,
        command: { type: 'CLEAR_FX', payload: { kind: 'cookiePulse' } },
        group: 'fx',
      });
      nextSnap = appendEggCoins(nextSnap, effects, coinsEarned);
      if (
        nextSnap.battle.buffs.length > 0 ||
        getComboMultiplier(nextSnap.game.currentCombo, nextSnap.game) >= 5
      ) {
        nextSnap = appendSkyRain(nextSnap, effects, 'coin', 2);
      }

      const x =
        cmd.clientX && typeof window !== 'undefined'
          ? Math.min(85, Math.max(15, (cmd.clientX / window.innerWidth) * 100))
          : 38;
      const y =
        cmd.clientY && typeof window !== 'undefined'
          ? Math.min(80, Math.max(20, (cmd.clientY / window.innerHeight) * 100))
          : 45;
      nextSnap = appendFloatingText(nextSnap, effects, `+${formatNumber(power)}`, x, y, '#ffe066');

      nextSnap = beginAttackTurn(
        nextSnap,
        effects,
        1.0,
        3.0,
        true,
        nextCombo,
        nextSnap.battle.currentWord.id,
        cmd.now
      );
      return { state: nextSnap, effects };
    }

    case 'KEY_INPUT': {
      if (
        snap.battle.gamePhase !== 'battle' ||
        snap.battle.turnPhase !== 'typing' ||
        snap.battle.sessionEnding ||
        !snap.battle.hordeEggs.some((e) => !e.isShattered)
      ) {
        return { state: snap, effects };
      }

      // Golden Babaa dual matching
      if (snap.battle.goldenEvent) {
        const expected = snap.battle.goldenEvent.bonusWord[snap.battle.goldenEvent.typedIndex];
        const mainExpected = snap.battle.typingSession.nextExpectedChars;
        const matchesGolden = Boolean(expected && cmd.key.toUpperCase() === expected);
        const matchesMain = mainExpected.includes(cmd.key.toLowerCase());

        if (matchesGolden && (snap.battle.goldenEvent.typedIndex > 0 || !matchesMain)) {
          const nextIdx = snap.battle.goldenEvent.typedIndex + 1;
          const baseSnap: AppSnapshot = {
            ...snap,
            battle: {
              ...snap.battle,
              lastActiveTypeAt: cmd.now,
              haloOpacity: Math.min(1, Math.max(0.55, snap.battle.haloOpacity + 0.1)),
            },
          };
          if (nextIdx >= snap.battle.goldenEvent.bonusWord.length) {
            return transitionBattle(baseSnap, { type: 'TRIGGER_GOLDEN', now: cmd.now })!;
          }
          effects.push({
            type: 'PLAY_SOUND',
            sound: 'type',
            combo: snap.game.currentCombo + nextIdx,
          });
          return {
            state: {
              ...baseSnap,
              battle: {
                ...baseSnap.battle,
                goldenEvent: baseSnap.battle.goldenEvent
                  ? { ...baseSnap.battle.goldenEvent, typedIndex: nextIdx }
                  : null,
              },
            },
            effects,
          };
        }
      }

      const result = snap.battle.typingSession.inputChar(cmd.key);
      if (result === 'hit' || result === 'complete') {
        const nextCombo = snap.game.currentCombo + 1;
        const tr = { ...snap.battle.sessionTracker };
        if (tr.startTime === null) tr.startTime = cmd.now;
        tr.keystrokes += 1;
        tr.maxCombo = Math.max(tr.maxCombo, nextCombo);

        const pps = getTotalPps(snap.game, snap.battle.buffs);
        const basePower = getEffectiveClickPower(
          { ...snap.game, currentCombo: nextCombo },
          snap.battle.buffs,
          pps
        );
        const wordBonus = result === 'complete' ? basePower * 5 : 0;
        const totalGained = basePower + wordBonus;

        const rarity = EGG_RARITIES[snap.game.currentEggRarity || 'normal'] ?? EGG_RARITIES.normal;
        const evoLevel = getSenbeiEvolution(snap.game.totalCookiesRun).current.level;
        const baseCoins = (1 + Math.floor(nextCombo / 15) + (evoLevel - 1)) * rarity.coinMultiplier;
        const coinsEarned = result === 'complete' ? baseCoins * 2 : baseCoins;

        const baseGemChance = result === 'complete' ? 0.1 : 0.004;
        const gemChance = Math.min(0.6, baseGemChance * rarity.gemRateMultiplier);
        const droppedGem = Math.random() < gemChance ? rollRandomGem() : null;
        const gemCoins = droppedGem ? droppedGem.coinValue : 0;

        effects.push({
          type: 'PLAY_SOUND',
          sound: result === 'complete' ? 'wordComplete' : 'type',
          combo: nextCombo,
          isFever: nextCombo >= 50,
        });

        let nextSnap: AppSnapshot = {
          ...snap,
          battle: {
            ...snap.battle,
            typingRevision: snap.battle.typingRevision + 1,
            keyTimestamps: [...snap.battle.keyTimestamps, cmd.now],
            lastActiveTypeAt: cmd.now,
            haloOpacity: Math.min(1, 0.52 + nextCombo * 0.015),
          },
          fx: { ...snap.fx, cookiePulse: true },
        };

        effects.push({
          type: 'SCHEDULE_COMMAND',
          delayMs: 80,
          command: { type: 'CLEAR_FX', payload: { kind: 'cookiePulse' } },
          group: 'fx',
        });
        nextSnap = appendEggCoins(nextSnap, effects, coinsEarned);

        if (droppedGem) {
          effects.push({ type: 'PLAY_SOUND', sound: 'achievement' });
          nextSnap = appendSkyRain(
            nextSnap,
            effects,
            'gem',
            1,
            droppedGem.color,
            droppedGem.highlightColor
          );
          nextSnap = {
            ...nextSnap,
            fx: {
              ...nextSnap.fx,
              achievementToast: `💎 宝石「${droppedGem.name}」(+🪙${formatNumber(gemCoins)})`,
            },
          };
          effects.push({
            type: 'SCHEDULE_COMMAND',
            delayMs: 2400,
            command: { type: 'CLEAR_FX', payload: { kind: 'achievementToast' } },
            group: 'fx',
          });
        }

        if (
          nextSnap.battle.buffs.length > 0 ||
          getComboMultiplier(nextCombo, nextSnap.game) >= 5
        ) {
          nextSnap = appendSkyRain(nextSnap, effects, 'coin', result === 'complete' ? 4 : 2);
        }

        // Streak-based minion healing (5 hits, 10-char CD)
        const statsForHeal = getPlayerBattleStats(nextSnap.game);
        const healers = statsForHeal.equippedMinions.filter((m) => m.card.trait === 'treasure');
        let healedAmount = 0;
        let healStreak = nextSnap.battle.healStreak;
        let healCooldown = nextSnap.battle.healCooldown;
        if (healers.length > 0) {
          if (healCooldown > 0) {
            healCooldown -= 1;
          } else {
            healStreak += 1;
            if (healStreak >= 5) {
              const totalHealerLv = healers.reduce((s, m) => s + m.level, 0);
              healedAmount = 8 + totalHealerLv * 4;
              healStreak = 0;
              healCooldown = 10;
              nextSnap = {
                ...nextSnap,
                fx: { ...nextSnap.fx, minionPulseId: healers[0].card.id },
              };
              effects.push({
                type: 'SCHEDULE_COMMAND',
                delayMs: 320,
                command: { type: 'CLEAR_FX', payload: { kind: 'minionAttackFx' } },
                group: 'fx',
              });
              nextSnap = appendFloatingText(
                nextSnap,
                effects,
                `💚 おとも回復 +${healedAmount} HP!`,
                32,
                62,
                '#34d399',
                true
              );
            }
          }
        }

        const isWordComplete = result === 'complete';
        tr.coinsEarned += totalGained + gemCoins;
        if (droppedGem) tr.gemsEarned += 1;

        const nextGems = { ...(nextSnap.game.collectedGems || {}) };
        if (droppedGem) {
          nextGems[droppedGem.id] = (nextGems[droppedGem.id] || 0) + 1;
        }
        const nextHp =
          healedAmount > 0
            ? Math.min(statsForHeal.maxHp, (nextSnap.game.playerHp ?? statsForHeal.maxHp) + healedAmount)
            : nextSnap.game.playerHp;

        nextSnap = {
          ...nextSnap,
          game: {
            ...nextSnap.game,
            cookies: nextSnap.game.cookies + totalGained + gemCoins,
            totalCookiesRun: nextSnap.game.totalCookiesRun + totalGained + gemCoins,
            totalCookiesAllTime: nextSnap.game.totalCookiesAllTime + totalGained + gemCoins,
            coinCount: (nextSnap.game.coinCount || 0) + coinsEarned + gemCoins,
            collectedGems: nextGems,
            playerHp: nextHp,
            totalKeystrokes: nextSnap.game.totalKeystrokes + 1,
            totalWordsCompleted: nextSnap.game.totalWordsCompleted + (isWordComplete ? 1 : 0),
            currentCombo: nextCombo,
            maxCombo: Math.max(nextSnap.game.maxCombo, nextCombo),
          },
          battle: {
            ...nextSnap.battle,
            healStreak,
            healCooldown,
            sessionTracker: tr,
          },
        };

        if (isWordComplete) {
          const elapsedSec = Math.max(0.4, (cmd.now - nextSnap.battle.wordStartTime) / 1000);
          const timeLimitSec = Math.max(2.6, nextSnap.battle.currentWord.reading.length * 0.42);
          const noMiss = tr.currentWordMisses === 0;
          const sfx = MANGA_SFX_WORDS[Math.floor(Math.random() * MANGA_SFX_WORDS.length)];
          nextSnap = appendFloatingText(
            nextSnap,
            effects,
            `${sfx} +${formatNumber(totalGained)}`,
            45,
            24,
            nextCombo >= 50 ? '#ff4d6d' : '#70e000',
            true
          );

          nextSnap = {
            ...nextSnap,
            battle: {
              ...nextSnap.battle,
              sessionTracker: { ...tr, currentWordMisses: 0, wordsDone: tr.wordsDone + 1 },
            },
          };

          nextSnap = beginAttackTurn(
            nextSnap,
            effects,
            elapsedSec,
            timeLimitSec,
            noMiss,
            nextCombo,
            nextSnap.battle.currentWord.id,
            cmd.now
          );
        } else {
          const stats = getPlayerBattleStats(nextSnap.game);
          const tapDmg = Math.max(2, Math.round(stats.atk * 0.14));
          const tapRes = applyDamageToHordePure(
            nextSnap,
            effects,
            tapDmg,
            false,
            0,
            undefined,
            { isTap: true },
            cmd.now
          );
          nextSnap = tapRes.snap;
          nextSnap = appendFloatingText(
            nextSnap,
            effects,
            `+${formatNumber(totalGained)}`,
            25 + Math.random() * 35,
            25 + Math.random() * 25,
            '#ffe066'
          );
        }
        return { state: nextSnap, effects };
      }

      // Miss
      effects.push({ type: 'PLAY_SOUND', sound: 'miss' });
      effects.push({
        type: 'SCHEDULE_COMMAND',
        delayMs: 180,
        command: { type: 'CLEAR_FX', payload: { kind: 'missShake' } },
        group: 'fx',
      });
      return {
        state: {
          ...snap,
          game: {
            ...snap.game,
            totalMisses: snap.game.totalMisses + 1,
            currentCombo: 0,
          },
          battle: {
            ...snap.battle,
            typingRevision: snap.battle.typingRevision + 1,
            healStreak: 0,
            sessionTracker: {
              ...snap.battle.sessionTracker,
              misses: snap.battle.sessionTracker.misses + 1,
              currentWordMisses: snap.battle.sessionTracker.currentWordMisses + 1,
            },
          },
          fx: { ...snap.fx, missShake: true },
        },
        effects,
      };
    }

    case 'ATTACK_STEP': {
      return {
        state: executeAttackStep(
          snap,
          effects,
          cmd.stepIndex,
          cmd.steps,
          cmd.elapsedSec,
          cmd.timeLimitSec,
          cmd.excludeWordId,
          cmd.now
        ),
        effects,
      };
    }

    case 'FINISH_ATTACK_SEQUENCE': {
      return {
        state: finishAttackSequencePure(
          snap,
          effects,
          cmd.elapsedSec,
          cmd.timeLimitSec,
          cmd.excludeWordId,
          cmd.now
        ),
        effects,
      };
    }

    case 'ADVANCE_NEXT_WORD': {
      if (snap.battle.sessionEnding || snap.battle.gamePhase !== 'battle') {
        return { state: snap, effects };
      }
      const nextWord = pickRandomWord(snap.game.selectedCategory, cmd.excludeWordId);
      return {
        state: {
          ...snap,
          battle: {
            ...snap.battle,
            turnPhase: 'typing',
            currentWord: nextWord,
            typingSession: new TypingSession(nextWord.reading, nextWord.isEnglish),
            typingRevision: snap.battle.typingRevision + 1,
            wordStartTime: cmd.now,
          },
        },
        effects,
      };
    }

    case 'SPAWN_NEXT_WAVE': {
      if (snap.battle.sessionEnding || snap.battle.gamePhase !== 'battle') {
        return { state: snap, effects };
      }
      const nextWave = spawnEggHorde(cmd.remainingGoal, cmd.hatchedSoFar);
      const nextWord = pickRandomWord(snap.game.selectedCategory, cmd.excludeWordId);
      return {
        state: {
          ...snap,
          battle: {
            ...snap.battle,
            turnPhase: 'typing',
            hordeEggs: nextWave,
            selectedEggId: nextWave[0]?.id ?? 0,
            currentWord: nextWord,
            typingSession: new TypingSession(nextWord.reading, nextWord.isEnglish),
            typingRevision: snap.battle.typingRevision + 1,
            wordStartTime: cmd.now,
          },
        },
        effects,
      };
    }

    case 'FINISH_SESSION': {
      const tr = snap.battle.sessionTracker;
      const durationSec = tr.startTime ? Math.max(0.5, (cmd.now - tr.startTime) / 1000) : 1;
      const kps = tr.keystrokes / durationSec;
      const totalAttempts = tr.keystrokes + tr.misses;
      const accuracy = totalAttempts > 0 ? (tr.keystrokes / totalAttempts) * 100 : 100;
      const isNewBestKps = kps > (snap.game.bestSessionKps || 0);

      const nextGame = {
        ...snap.game,
        bestSessionKps: Math.max(snap.game.bestSessionKps || 0, kps),
        sessionsCompleted: (snap.game.sessionsCompleted || 0) + 1,
      };
      effects.push({ type: 'SAVE_GAME', game: nextGame });

      return {
        state: {
          ...snap,
          game: nextGame,
          battle: {
            ...snap.battle,
            isVictoryLinger: false,
            sessionSummary: {
              wordsCompleted: tr.wordsDone,
              durationSec,
              kps,
              accuracy,
              keystrokes: tr.keystrokes,
              misses: tr.misses,
              maxCombo: tr.maxCombo,
              coinsEarned: tr.coinsEarned,
              gemsEarned: tr.gemsEarned,
              keysEarned: tr.keysEarned,
              eggsHatched: tr.eggsHatched,
              isNewBestKps,
            },
          },
        },
        effects,
      };
    }

    default:
      return null;
  }
}
