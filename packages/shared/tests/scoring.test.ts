import { describe, it, expect } from 'vitest';
import {
  applyDelivery,
  computeCRR,
  computeRRR,
  formatOvers,
  type InningsState,
  type DeliveryInput,
} from '../src/scoring.js';

function createInitialInnings(target: number | null = null, maxOvers = 20): InningsState {
  const battingOrder = Array.from({ length: 11 }, (_, i) => `bat-${i + 1}`);
  const bowlerIds = Array.from({ length: 5 }, (_, i) => `bowl-${i + 1}`);

  const batters: InningsState['batters'] = {};
  for (const id of battingOrder) {
    batters[id] = {
      id,
      name: `Batter ${id}`,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      isOut: false,
      dismissalText: null,
    };
  }

  const bowlers: InningsState['bowlers'] = {};
  for (const id of bowlerIds) {
    bowlers[id] = {
      id,
      name: `Bowler ${id}`,
      legalBalls: 0,
      maidens: 0,
      runsConceded: 0,
      wickets: 0,
      overRunsCharged: 0,
    };
  }

  return {
    number: target === null ? 1 : 2,
    battingTeamId: 'team-a',
    bowlingTeamId: 'team-b',
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, total: 0 },
    target,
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

function assertInvariants(state: InningsState) {
  const batterRunsSum = Object.values(state.batters).reduce((s, b) => s + b.runs, 0);
  expect(state.runs).toBe(batterRunsSum + state.extras.total);

  const dismissedCount = Object.values(state.batters).filter((b) => b.isOut).length;
  expect(state.wickets).toBe(dismissedCount);

  const bowlerLegalBalls = Object.values(state.bowlers).reduce((s, b) => s + b.legalBalls, 0);
  expect(bowlerLegalBalls).toBe(state.legalBalls);

  if (!state.isComplete && state.wickets < 10) {
    expect(state.strikerId).not.toBe(state.nonStrikerId);
    expect(state.batters[state.strikerId]?.isOut).toBe(false);
    expect(state.batters[state.nonStrikerId]?.isOut).toBe(false);
  }
}

describe('Scoring Reducer (§4)', () => {
  it('handles runs off bat (dot, 1, 4 boundary) and strike rotation', () => {
    let s = createInitialInnings();
    s = applyDelivery(s, {
      batterRuns: 1,
      extraRuns: 0,
      extraType: null,
      isBoundary: false,
      isWicket: false,
      dismissalType: null,
      dismissedPlayerId: null,
      fielderId: null,
    });
    expect(s.runs).toBe(1);
    expect(s.legalBalls).toBe(1);
    expect(s.strikerId).toBe('bat-2');
    expect(s.batters['bat-1']?.runs).toBe(1);
    expect(s.batters['bat-1']?.balls).toBe(1);
    expect(s.bowlers['bowl-1']?.runsConceded).toBe(1);
    assertInvariants(s);

    // Boundary 4 does not rotate strike
    s = applyDelivery(s, {
      batterRuns: 4,
      extraRuns: 0,
      extraType: null,
      isBoundary: true,
      isWicket: false,
      dismissalType: null,
      dismissedPlayerId: null,
      fielderId: null,
    });
    expect(s.runs).toBe(5);
    expect(s.strikerId).toBe('bat-2');
    expect(s.batters['bat-2']?.fours).toBe(1);
    assertInvariants(s);
  });

  it('handles wide (1 + runs), no-ball + bat, no-ball + byes, and free hit', () => {
    let s = createInitialInnings();
    // Wide + 1 run run -> 2 extras, no legal ball, no batter ball, strike rotates
    s = applyDelivery(s, {
      batterRuns: 0,
      extraRuns: 2,
      extraType: 'WD',
      isBoundary: false,
      isWicket: false,
      dismissalType: null,
      dismissedPlayerId: null,
      fielderId: null,
    });
    expect(s.runs).toBe(2);
    expect(s.legalBalls).toBe(0);
    expect(s.batters['bat-1']?.balls).toBe(0);
    expect(s.bowlers['bowl-1']?.runsConceded).toBe(2);
    expect(s.strikerId).toBe('bat-2');
    assertInvariants(s);

    // No-ball + 4 off bat -> 5 runs, no legal ball, batter gets 4 & 1 ball, free hit active
    s = applyDelivery(s, {
      batterRuns: 4,
      extraRuns: 1,
      extraType: 'NB',
      isBoundary: true,
      isWicket: false,
      dismissalType: null,
      dismissedPlayerId: null,
      fielderId: null,
    });
    expect(s.runs).toBe(7);
    expect(s.legalBalls).toBe(0);
    expect(s.isFreeHit).toBe(true);
    expect(s.batters['bat-2']?.runs).toBe(4);
    expect(s.batters['bat-2']?.balls).toBe(1);
    expect(s.bowlers['bowl-1']?.runsConceded).toBe(7);
    assertInvariants(s);

    // Wide on a free hit keeps free hit active
    s = applyDelivery(s, {
      batterRuns: 0,
      extraRuns: 1,
      extraType: 'WD',
      isBoundary: false,
      isWicket: false,
      dismissalType: null,
      dismissedPlayerId: null,
      fielderId: null,
    });
    expect(s.isFreeHit).toBe(true);
    assertInvariants(s);

    // No-ball + 2 byes -> 3 runs, bowler charged 1 penalty only
    s = applyDelivery(s, {
      batterRuns: 0,
      extraRuns: 3,
      extraType: 'NB',
      isBoundary: false,
      isWicket: false,
      dismissalType: null,
      dismissedPlayerId: null,
      fielderId: null,
    });
    expect(s.runs).toBe(11);
    expect(s.bowlers['bowl-1']?.runsConceded).toBe(9); // 7 + 1 (WD) + 1 (NB penalty)
    assertInvariants(s);
  });

  it('tracks maidens, over end strike swap, and CRR/RRR null safety', () => {
    expect(computeCRR(0, 0)).toBeNull();
    expect(computeRRR(100, null, 60, 20)).toBeNull();
    expect(computeRRR(100, 150, 120, 20)).toBeNull();
    expect(formatOvers(75)).toBe('12.3');

    let s = createInitialInnings();
    for (let i = 0; i < 6; i++) {
      s = applyDelivery(s, {
        batterRuns: 0,
        extraRuns: 0,
        extraType: null,
        isBoundary: false,
        isWicket: false,
        dismissalType: null,
        dismissedPlayerId: null,
        fielderId: null,
        nextBowlerId: 'bowl-2',
      });
    }
    expect(s.legalBalls).toBe(6);
    expect(s.bowlers['bowl-1']?.maidens).toBe(1);
    expect(s.strikerId).toBe('bat-2');
    expect(s.bowlerId).toBe('bowl-2');
    assertInvariants(s);
  });

  it('property test: invariants hold over 1,000 seeded games', { timeout: 30000 }, () => {
    // Simple deterministic LCG for property test
    let seed = 123456789;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0x100000000;
    };

    for (let g = 0; g < 1000; g++) {
      let s = createInitialInnings(null, 20);
      let safety = 0;
      while (!s.isComplete && safety < 300) {
        safety++;
        const r = rand();
        let input: DeliveryInput;
        if (r < 0.04) {
          // Wide
          input = {
            batterRuns: 0,
            extraRuns: 1,
            extraType: 'WD',
            isBoundary: false,
            isWicket: false,
            dismissalType: null,
            dismissedPlayerId: null,
            fielderId: null,
          };
        } else if (r < 0.06) {
          // No-ball
          input = {
            batterRuns: 1,
            extraRuns: 1,
            extraType: 'NB',
            isBoundary: false,
            isWicket: false,
            dismissalType: null,
            dismissedPlayerId: null,
            fielderId: null,
          };
        } else if (r < 0.11 && !s.isFreeHit) {
          // Wicket
          input = {
            batterRuns: 0,
            extraRuns: 0,
            extraType: null,
            isBoundary: false,
            isWicket: true,
            dismissalType: 'CAUGHT',
            dismissedPlayerId: s.strikerId,
            fielderId: 'bowl-2',
            nextBowlerId: `bowl-${(Math.floor(s.legalBalls / 6) % 4) + 2}`,
          };
        } else {
          const runs = r < 0.45 ? 0 : r < 0.75 ? 1 : r < 0.9 ? 4 : 6;
          input = {
            batterRuns: runs,
            extraRuns: 0,
            extraType: null,
            isBoundary: runs === 4 || runs === 6,
            isWicket: false,
            dismissalType: null,
            dismissedPlayerId: null,
            fielderId: null,
            nextBowlerId: `bowl-${(Math.floor(s.legalBalls / 6) % 4) + 2}`,
          };
        }
        s = applyDelivery(s, input);
        assertInvariants(s);
      }
      expect(s.isComplete).toBe(true);
    }
  });
});
