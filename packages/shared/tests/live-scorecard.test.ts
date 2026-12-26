import { describe, it, expect } from 'vitest';
import {
  applyDelivery,
  computeEconomyRate,
  computeStrikeRate,
  formatOvers,
  type DeliveryInput,
  type InningsState,
} from '../src/scoring.js';

function createInitialInnings(number: 1 | 2 = 1): InningsState {
  return {
    number,
    battingTeamId: number === 1 ? 'team-a' : 'team-b',
    bowlingTeamId: number === 1 ? 'team-b' : 'team-a',
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, total: 0 },
    target: number === 2 ? 150 : null,
    maxOvers: 20,
    strikerId: 'p1',
    nonStrikerId: 'p2',
    bowlerId: 'b1',
    lastOverBowlerId: null,
    isFreeHit: false,
    isComplete: false,
    battingOrder: ['p1', 'p2', 'p3', 'p4'],
    nextBatterIndex: 2,
    batters: {
      p1: { id: 'p1', name: 'Batter One', runs: 0, balls: 0, fours: 0, sixes: 0, isOut: false, dismissalText: null },
      p2: { id: 'p2', name: 'Batter Two', runs: 0, balls: 0, fours: 0, sixes: 0, isOut: false, dismissalText: null },
      p3: { id: 'p3', name: 'Batter Three', runs: 0, balls: 0, fours: 0, sixes: 0, isOut: false, dismissalText: null },
      p4: { id: 'p4', name: 'Batter Four', runs: 0, balls: 0, fours: 0, sixes: 0, isOut: false, dismissalText: null },
    },
    bowlers: {
      b1: { id: 'b1', name: 'Bowler One', legalBalls: 0, maidens: 0, runsConceded: 0, wickets: 0, overRunsCharged: 0 },
      b2: { id: 'b2', name: 'Bowler Two', legalBalls: 0, maidens: 0, runsConceded: 0, wickets: 0, overRunsCharged: 0 },
    },
  };
}

function ball(overrides: Partial<DeliveryInput> = {}): DeliveryInput {
  return {
    batterRuns: 0,
    extraRuns: 0,
    extraType: null,
    isBoundary: false,
    isWicket: false,
    dismissalType: null,
    dismissedPlayerId: null,
    fielderId: null,
    nextBowlerId: 'b2',
    ...overrides,
  };
}

describe('Live batting & bowling scorecard calculations', () => {
  it('computes strike rate and economy rate safely', () => {
    expect(computeStrikeRate(0, 0)).toBeNull();
    expect(computeStrikeRate(25, 10)).toBeCloseTo(250);
    expect(computeStrikeRate(12, 9)).toBeCloseTo(133.333, 2);

    expect(computeEconomyRate(0, 0)).toBeNull();
    expect(computeEconomyRate(0, 6)).toBe(0);
    expect(computeEconomyRate(9, 6)).toBe(9);
    expect(computeEconomyRate(10, 3)).toBe(20);
  });

  it('tracks maiden over, dot balls, and rotates strike & bowler after 6 legal balls', () => {
    let state = createInitialInnings(1);
    for (let i = 0; i < 6; i++) {
      state = applyDelivery(state, ball({ batterRuns: 0, nextBowlerId: 'b2' }));
    }

    expect(formatOvers(state.bowlers.b1!.legalBalls)).toBe('1.0');
    expect(state.bowlers.b1!.maidens).toBe(1);
    expect(state.bowlers.b1!.runsConceded).toBe(0);
    expect(computeEconomyRate(state.bowlers.b1!.runsConceded, state.bowlers.b1!.legalBalls)).toBe(0);
    expect(state.strikerId).toBe('p2'); // strike swapped at end of over
    expect(state.bowlerId).toBe('b2'); // bowler rotated at end of over
  });

  it('updates batter runs, 4s, 6s, SR, strike rotation, wickets, and new batter accurately', () => {
    let state = createInitialInnings(1);
    state = applyDelivery(state, ball({ batterRuns: 4, isBoundary: true })); // p1: 4(1)
    state = applyDelivery(state, ball({ batterRuns: 1 })); // p1: 5(2), rotates to p2
    expect(state.strikerId).toBe('p2');

    state = applyDelivery(state, ball({ batterRuns: 6, isBoundary: true })); // p2: 6(1)
    state = applyDelivery(
      state,
      ball({
        isWicket: true,
        dismissalType: 'BOWLED',
        dismissedPlayerId: 'p2',
      }),
    ); // p2 out, p3 enters on strike

    expect(state.batters.p1!.runs).toBe(5);
    expect(state.batters.p1!.balls).toBe(2);
    expect(state.batters.p1!.fours).toBe(1);
    expect(computeStrikeRate(state.batters.p1!.runs, state.batters.p1!.balls)).toBeCloseTo(250);

    expect(state.batters.p2!.isOut).toBe(true);
    expect(state.batters.p2!.sixes).toBe(1);
    expect(state.strikerId).toBe('p3');
    expect(state.nonStrikerId).toBe('p1');
    expect(state.bowlers.b1!.wickets).toBe(1);
    expect(state.bowlers.b1!.runsConceded).toBe(11);
    expect(state.bowlers.b1!.legalBalls).toBe(4);
    expect(computeEconomyRate(11, 4)).toBeCloseTo(16.5);
  });

  it('keeps innings 2 state isolated from innings 1', () => {
    const inn1 = applyDelivery(createInitialInnings(1), ball({ batterRuns: 6, isBoundary: true }));
    const inn2 = createInitialInnings(2);

    expect(inn1.runs).toBe(6);
    expect(inn2.runs).toBe(0);
    expect(inn2.number).toBe(2);
    expect(inn2.target).toBe(150);
    expect(inn2.batters.p1!.runs).toBe(0);
    expect(inn2.bowlers.b1!.legalBalls).toBe(0);
  });
});
