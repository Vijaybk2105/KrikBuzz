import { describe, it, expect } from 'vitest';
import { calculateRevisedDlsTarget, getResourcePercentage } from '../src/dls.js';
import { applyDelivery, type InningsState } from '../src/scoring.js';

function makeInnings(maxOvers = 20): InningsState {
  const battingOrder = Array.from({ length: 11 }, (_, i) => `bat-${i + 1}`);
  const batters: InningsState['batters'] = {};
  for (const id of battingOrder) {
    batters[id] = { id, name: id, runs: 0, balls: 0, fours: 0, sixes: 0, isOut: false, dismissalText: null };
  }
  const bowlers: InningsState['bowlers'] = {
    'bowl-1': { id: 'bowl-1', name: 'bowl-1', legalBalls: 0, maidens: 0, runsConceded: 0, wickets: 0, overRunsCharged: 0 },
  };
  return {
    number: 1,
    battingTeamId: 't1',
    bowlingTeamId: 't2',
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, total: 0 },
    target: null,
    maxOvers,
    strikerId: 'bat-1',
    nonStrikerId: 'bat-2',
    bowlerId: 'bowl-1',
    lastOverBowlerId: null,
    isFreeHit: false,
    isComplete: false,
    battingOrder,
    nextBatterIndex: 2,
    batters,
    bowlers,
  };
}

describe('DLS Demonstration Resource Model', () => {
  it('returns 100% resources at 20 overs, 0 wickets', () => {
    expect(getResourcePercentage(20, 0)).toBe(100);
    expect(getResourcePercentage(0, 0)).toBe(0);
  });

  it('reduces target when overs are lost in 2nd innings', () => {
    const res = calculateRevisedDlsTarget({
      team1Runs: 180,
      oversAvailableBefore: 20,
      oversLost: 5,
      wicketsLostAtInterruption: 2,
      legalBallsBowledInInnings2: 30, // 5 overs bowled
    });
    expect(res.isApproximation).toBe(true);
    expect(res.isMatchAbandoned).toBe(false);
    expect(res.revisedMaxOvers).toBe(15);
    expect(res.revisedTarget).toBeLessThan(181);
    expect(res.revisedTarget).toBeGreaterThan(100);
  });

  it('marks match abandoned when revised overs < 5', () => {
    const res = calculateRevisedDlsTarget({
      team1Runs: 160,
      oversAvailableBefore: 20,
      oversLost: 16,
      wicketsLostAtInterruption: 1,
      legalBallsBowledInInnings2: 0,
    });
    expect(res.isMatchAbandoned).toBe(true);
    expect(res.revisedMaxOvers).toBe(4);
  });

  it('enforces revised 15-over limit (90 legal balls) and preserves prior runs/wickets', () => {
    let state = makeInnings(20);
    // Bowl 10 overs (60 legal balls) with 1 run per ball
    for (let i = 0; i < 60; i++) {
      state = applyDelivery(state, {
        batterRuns: 1,
        extraRuns: 0,
        extraType: null,
        isBoundary: false,
        isWicket: false,
        dismissalType: null,
        dismissedPlayerId: null,
        fielderId: null,
      });
    }
    expect(state.runs).toBe(60);
    expect(state.legalBalls).toBe(60);
    expect(state.isComplete).toBe(false);

    // Rain interruption reduces maxOvers by 5 -> 15 overs
    const dls = calculateRevisedDlsTarget({
      team1Runs: 60,
      oversAvailableBefore: 20,
      oversLost: 5,
      wicketsLostAtInterruption: 0,
      legalBallsBowledInInnings2: 60,
    });
    state = { ...state, maxOvers: dls.revisedMaxOvers };
    expect(state.maxOvers).toBe(15);

    // Bowl remaining 5 overs (30 legal balls) -> 90 total legal balls
    for (let i = 0; i < 30; i++) {
      state = applyDelivery(state, {
        batterRuns: 1,
        extraRuns: 0,
        extraType: null,
        isBoundary: false,
        isWicket: false,
        dismissalType: null,
        dismissedPlayerId: null,
        fielderId: null,
      });
    }
    expect(state.legalBalls).toBe(90);
    expect(state.runs).toBe(90);
    expect(state.isComplete).toBe(true);

    // Cannot continue beyond revised limit
    expect(() =>
      applyDelivery(state, {
        batterRuns: 0,
        extraRuns: 0,
        extraType: null,
        isBoundary: false,
        isWicket: false,
        dismissalType: null,
        dismissedPlayerId: null,
        fielderId: null,
      }),
    ).toThrow();
  });

  it('does not count wides/no-balls toward revised 15-over (90 legal balls) limit', () => {
    let state = makeInnings(15);
    // Bowl 1 wide and 1 no-ball first
    state = applyDelivery(state, {
      batterRuns: 0,
      extraRuns: 1,
      extraType: 'WD',
      isBoundary: false,
      isWicket: false,
      dismissalType: null,
      dismissedPlayerId: null,
      fielderId: null,
    });
    state = applyDelivery(state, {
      batterRuns: 1,
      extraRuns: 1,
      extraType: 'NB',
      isBoundary: false,
      isWicket: false,
      dismissalType: null,
      dismissedPlayerId: null,
      fielderId: null,
    });
    expect(state.legalBalls).toBe(0);
    expect(state.isComplete).toBe(false);

    // Bowl 90 legal balls
    for (let i = 0; i < 90; i++) {
      state = applyDelivery(state, {
        batterRuns: 0,
        extraRuns: 0,
        extraType: null,
        isBoundary: false,
        isWicket: false,
        dismissalType: null,
        dismissedPlayerId: null,
        fielderId: null,
      });
    }
    expect(state.legalBalls).toBe(90);
    expect(state.isComplete).toBe(true);
  });
});
