import type { DismissalType, ExtraType } from './index.js';

export interface BatterState {
  id: string;
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  isOut: boolean;
  dismissalText: string | null;
}

export interface BowlerState {
  id: string;
  name: string;
  legalBalls: number;
  maidens: number;
  runsConceded: number;
  wickets: number;
  overRunsCharged: number;
}

export interface InningsState {
  number: 1 | 2;
  battingTeamId: string;
  bowlingTeamId: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  extras: {
    wides: number;
    noBalls: number;
    byes: number;
    legByes: number;
    total: number;
  };
  target: number | null;
  maxOvers: number;
  strikerId: string;
  nonStrikerId: string;
  bowlerId: string;
  lastOverBowlerId: string | null;
  isFreeHit: boolean;
  isComplete: boolean;
  battingOrder: string[];
  nextBatterIndex: number;
  batters: Record<string, BatterState>;
  bowlers: Record<string, BowlerState>;
}

export interface DeliveryInput {
  batterRuns: number;
  extraRuns: number;
  extraType: ExtraType | null;
  isBoundary: boolean;
  isWicket: boolean;
  dismissalType: DismissalType | null;
  dismissedPlayerId: string | null;
  fielderId: string | null;
  nextBowlerId?: string;
}

export function formatOvers(legalBalls: number): string {
  const completed = Math.floor(legalBalls / 6);
  const balls = legalBalls % 6;
  return `${completed}.${balls}`;
}

export function computeStrikeRate(runs: number, balls: number): number | null {
  if (balls <= 0) return null;
  return (runs * 100) / balls;
}

export function computeEconomyRate(runsConceded: number, legalBalls: number): number | null {
  if (legalBalls <= 0) return null;
  return (runsConceded * 6) / legalBalls;
}

export function computeCRR(runs: number, legalBalls: number): number | null {
  if (legalBalls <= 0) return null;
  return (runs * 6) / legalBalls;
}

export function computeRRR(
  runs: number,
  target: number | null,
  legalBalls: number,
  maxOvers: number,
): number | null {
  if (target === null) return null;
  const ballsRemaining = maxOvers * 6 - legalBalls;
  if (ballsRemaining <= 0) return null;
  const runsNeeded = Math.max(0, target - runs);
  return (runsNeeded * 6) / ballsRemaining;
}

export function isLegalDelivery(extraType: ExtraType | null): boolean {
  return extraType !== 'WD' && extraType !== 'NB';
}

export function getBallInOver(prevLegalBalls: number, isLegal: boolean): number {
  if (!isLegal) return 0;
  return (prevLegalBalls % 6) + 1;
}

export function getDeliveryDisplayLabel(delivery: {
  over: number;
  ball: number;
  isLegal: boolean;
  extraType: ExtraType | null;
}): string {
  if (!delivery.isLegal || delivery.extraType === 'WD' || delivery.extraType === 'NB') {
    return delivery.extraType === 'NB' ? 'NB' : delivery.extraType === 'WD' ? 'WD' : 'EXTRA';
  }
  return `${delivery.over}.${delivery.ball}`;
}

export function isAllowedDismissal(
  dismissalType: DismissalType,
  extraType: ExtraType | null,
  isFreeHit: boolean,
): boolean {
  if (dismissalType === 'RETIRED_OUT') {
    return true;
  }
  if (extraType === 'NB' || isFreeHit) {
    return dismissalType === 'RUN_OUT';
  }
  if (extraType === 'WD') {
    return dismissalType === 'STUMPED' || dismissalType === 'RUN_OUT' || dismissalType === 'HIT_WICKET';
  }
  return true;
}

export function isBowlerWicket(dismissalType: DismissalType): boolean {
  return dismissalType !== 'RUN_OUT' && dismissalType !== 'RETIRED_OUT';
}

export function formatDismissalText(params: {
  dismissalType: DismissalType | string;
  bowlerName?: string | null;
  fielderName?: string | null;
  assistFielderName?: string | null;
  bowlerId?: string | null;
  fielderId?: string | null;
}): string {
  const bowler = params.bowlerName?.trim() || null;
  const fielder = params.fielderName?.trim() || null;
  const assist = params.assistFielderName?.trim() || null;
  const isCaughtAndBowled =
    params.dismissalType === 'CAUGHT_AND_BOWLED' ||
    (params.dismissalType === 'CAUGHT' &&
      Boolean(
        (params.bowlerId && params.fielderId && params.bowlerId === params.fielderId) ||
          (bowler && fielder && bowler.toLowerCase() === fielder.toLowerCase()),
      ));

  switch (params.dismissalType) {
    case 'BOWLED':
      return bowler ? `b ${bowler}` : 'bowled';
    case 'CAUGHT_AND_BOWLED':
      return bowler ? `c & b ${bowler}` : 'c & b';
    case 'CAUGHT':
      if (isCaughtAndBowled) return bowler ? `c & b ${bowler}` : 'c & b';
      if (fielder && bowler) return `c ${fielder} b ${bowler}`;
      if (bowler) return `c b ${bowler}`;
      if (fielder) return `c ${fielder}`;
      return 'caught';
    case 'LBW':
      return bowler ? `lbw b ${bowler}` : 'lbw';
    case 'RUN_OUT':
      if (fielder && assist) return `run out (${fielder} / ${assist})`;
      if (fielder) return `run out (${fielder})`;
      return 'run out';
    case 'STUMPED':
      if (fielder && bowler) return `st ${fielder} b ${bowler}`;
      if (bowler) return `st b ${bowler}`;
      if (fielder) return `st ${fielder}`;
      return 'stumped';
    case 'HIT_WICKET':
      return bowler ? `hit wicket b ${bowler}` : 'hit wicket';
    case 'RETIRED_OUT':
      return 'retired out';
    default:
      return params.dismissalType;
  }
}

export function formatDismissalLine(params: {
  playerOutName?: string | null;
  dismissalType: DismissalType | string;
  bowlerName?: string | null;
  fielderName?: string | null;
  assistFielderName?: string | null;
  bowlerId?: string | null;
  fielderId?: string | null;
}): string {
  const method = formatDismissalText(params);
  const outName = params.playerOutName?.trim();
  return outName ? `${outName} ${method}` : method;
}

export function applyDelivery(prev: InningsState, input: DeliveryInput): InningsState {
  if (prev.isComplete) {
    throw new Error('Cannot apply delivery to a completed innings');
  }

  const state: InningsState = structuredClone(prev);
  const striker = state.batters[state.strikerId];
  const nonStriker = state.batters[state.nonStrikerId];
  const bowler = state.bowlers[state.bowlerId];

  if (!striker || !nonStriker || !bowler) {
    throw new Error('Invalid striker, non-striker, or bowler in state');
  }
  if (striker.isOut || nonStriker.isOut) {
    throw new Error('Dismissed batter cannot be at the crease');
  }
  if (state.strikerId === state.nonStrikerId) {
    throw new Error('Striker and non-striker must be different players');
  }

  const legal = isLegalDelivery(input.extraType);
  const totalRuns = input.batterRuns + input.extraRuns;

  if (input.isWicket) {
    if (!input.dismissalType || !input.dismissedPlayerId) {
      throw new Error('Wicket requires dismissalType and dismissedPlayerId');
    }
    if (!isAllowedDismissal(input.dismissalType, input.extraType, state.isFreeHit)) {
      throw new Error(`Dismissal ${input.dismissalType} not allowed on ${input.extraType ?? 'normal'} / freeHit=${state.isFreeHit}`);
    }
    if (
      input.dismissedPlayerId !== state.strikerId &&
      input.dismissedPlayerId !== state.nonStrikerId
    ) {
      throw new Error('Dismissed player must be striker or non-striker');
    }
  }

  // 1. Batter balls faced & runs
  let bowlerCharged = 0;
  let runsActuallyRun = 0;

  if (input.extraType === null) {
    // Runs off bat
    striker.balls += 1;
    striker.runs += input.batterRuns;
    if (input.isBoundary && input.batterRuns === 4) striker.fours += 1;
    if (input.isBoundary && input.batterRuns === 6) striker.sixes += 1;
    bowlerCharged = input.batterRuns;
    runsActuallyRun = input.isBoundary ? 0 : input.batterRuns;
  } else if (input.extraType === 'WD') {
    // Wide: 1 + any runs run or boundary; not legal, no batter ball faced, no batter runs, bowler charged all
    state.extras.wides += totalRuns;
    state.extras.total += totalRuns;
    bowlerCharged = totalRuns;
    const extraNonPenalty = Math.max(0, input.extraRuns - 1);
    runsActuallyRun = input.isBoundary ? 0 : extraNonPenalty;
  } else if (input.extraType === 'NB') {
    // No-ball: 1 penalty + either bat runs or byes/leg-byes
    const nbPenalty = 1;
    const extraNonPenalty = Math.max(0, input.extraRuns - nbPenalty);
    state.extras.noBalls += nbPenalty;
    state.extras.total += nbPenalty;
    striker.balls += 1;

    if (input.batterRuns > 0) {
      striker.runs += input.batterRuns;
      if (input.isBoundary && input.batterRuns === 4) striker.fours += 1;
      if (input.isBoundary && input.batterRuns === 6) striker.sixes += 1;
      bowlerCharged = nbPenalty + input.batterRuns;
      runsActuallyRun = input.isBoundary ? 0 : input.batterRuns;
    } else {
      // No-ball + byes or leg-byes: bowler charged 1 penalty only
      state.extras.byes += extraNonPenalty;
      state.extras.total += extraNonPenalty;
      bowlerCharged = nbPenalty;
      runsActuallyRun = input.isBoundary ? 0 : extraNonPenalty;
    }
  } else if (input.extraType === 'B' || input.extraType === 'LB') {
    // Byes or leg-byes: legal, batter ball faced, no batter runs, bowler charged 0
    striker.balls += 1;
    if (input.extraType === 'B') state.extras.byes += input.extraRuns;
    else state.extras.legByes += input.extraRuns;
    state.extras.total += input.extraRuns;
    bowlerCharged = 0;
    runsActuallyRun = input.isBoundary ? 0 : input.extraRuns;
  }

  // 2. Team & bowler runs
  state.runs += totalRuns;
  bowler.runsConceded += bowlerCharged;
  bowler.overRunsCharged += bowlerCharged;

  // 3. Legal balls & maiden tracking
  let overEnded = false;
  if (legal) {
    state.legalBalls += 1;
    bowler.legalBalls += 1;
    if (state.legalBalls % 6 === 0) {
      overEnded = true;
      if (bowler.overRunsCharged === 0) {
        bowler.maidens += 1;
      }
      bowler.overRunsCharged = 0;
    }
  }

  // 4. Free hit state for NEXT ball
  if (input.extraType === 'NB') {
    state.isFreeHit = true;
  } else if (input.extraType === 'WD') {
    // Wide on a free hit keeps it active; otherwise stays false
  } else {
    state.isFreeHit = false;
  }

  // 5. Strike rotation from runs actually run (before wicket replacement)
  if (runsActuallyRun % 2 === 1) {
    const tmp = state.strikerId;
    state.strikerId = state.nonStrikerId;
    state.nonStrikerId = tmp;
  }

  // 6. Wicket handling
  if (input.isWicket && input.dismissedPlayerId && input.dismissalType) {
    state.wickets += 1;
    const outBatter = state.batters[input.dismissedPlayerId]!;
    outBatter.isOut = true;
    const fielderName = input.fielderId
      ? state.batters[input.fielderId]?.name ?? state.bowlers[input.fielderId]?.name ?? null
      : null;
    outBatter.dismissalText = formatDismissalText({
      dismissalType: input.dismissalType,
      bowlerName: bowler.name,
      fielderName,
      bowlerId: bowler.id,
      fielderId: input.fielderId,
    });

    if (isBowlerWicket(input.dismissalType)) {
      bowler.wickets += 1;
    }

    if (state.wickets < 10) {
      const nextId = state.battingOrder[state.nextBatterIndex];
      if (!nextId) {
        throw new Error('No next batter available in battingOrder');
      }
      state.nextBatterIndex += 1;

      if (input.dismissalType === 'CAUGHT' || input.dismissalType === 'CAUGHT_AND_BOWLED') {
        // Caught: new batter takes strike (unless over has ended, handled below)
        if (input.dismissedPlayerId === state.strikerId) {
          state.strikerId = nextId;
        } else {
          // If somehow nonStriker was marked, still put new batter on strike
          state.nonStrikerId = state.strikerId;
          state.strikerId = nextId;
        }
      } else {
        if (input.dismissedPlayerId === state.strikerId) {
          state.strikerId = nextId;
        } else {
          state.nonStrikerId = nextId;
        }
      }
    }
  }

  // 7. End of over strike swap & bowler rotation
  if (overEnded) {
    const tmp = state.strikerId;
    state.strikerId = state.nonStrikerId;
    state.nonStrikerId = tmp;
    state.lastOverBowlerId = state.bowlerId;
    if (input.nextBowlerId) {
      state.bowlerId = input.nextBowlerId;
    }
  }

  // 8. Innings completion check (10 wickets, overs limit, or target passed)
  if (
    state.wickets >= 10 ||
    state.legalBalls >= state.maxOvers * 6 ||
    (state.target !== null && state.runs >= state.target)
  ) {
    state.isComplete = true;
  }

  return state;
}
