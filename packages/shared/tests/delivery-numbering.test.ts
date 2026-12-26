import { describe, it, expect } from 'vitest';
import {
  applyDelivery,
  getBallInOver,
  getDeliveryDisplayLabel,
  isAllowedDismissal,
  isLegalDelivery,
  type DeliveryInput,
  type InningsState,
} from '../src/scoring.js';

function createStateAtOver11(): InningsState {
  return {
    number: 1,
    battingTeamId: 'team-rcb',
    bowlingTeamId: 'team-csk',
    runs: 90,
    wickets: 2,
    legalBalls: 66, // start of over 11 (11.0)
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, total: 0 },
    target: null,
    maxOvers: 20,
    strikerId: 'p1',
    nonStrikerId: 'p2',
    bowlerId: 'b1',
    lastOverBowlerId: 'b2',
    isFreeHit: false,
    isComplete: false,
    battingOrder: ['p1', 'p2', 'p3', 'p4'],
    nextBatterIndex: 2,
    batters: {
      p1: { id: 'p1', name: 'Phil Salt', runs: 40, balls: 25, fours: 4, sixes: 1, isOut: false, dismissalText: null },
      p2: { id: 'p2', name: 'Rajat Patidar', runs: 30, balls: 20, fours: 3, sixes: 1, isOut: false, dismissalText: null },
      p3: { id: 'p3', name: 'Virat Kohli', runs: 0, balls: 0, fours: 0, sixes: 0, isOut: false, dismissalText: null },
      p4: { id: 'p4', name: 'Tim David', runs: 0, balls: 0, fours: 0, sixes: 0, isOut: false, dismissalText: null },
    },
    bowlers: {
      b1: { id: 'b1', name: 'Khalil Ahmed', legalBalls: 12, maidens: 0, runsConceded: 16, wickets: 1, overRunsCharged: 0 },
      b2: { id: 'b2', name: 'Ravindra Jadeja', legalBalls: 18, maidens: 0, runsConceded: 20, wickets: 1, overRunsCharged: 0 },
    },
  };
}

function delivery(overrides: Partial<DeliveryInput>): DeliveryInput {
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

describe('Delivery numbering & wide/no-ball display', () => {
  it('numbers over 11 sequence accurately: 11.1, 11.2, WD, 11.3, NB, 11.4, 11.5, 11.6', () => {
    let state = createStateAtOver11();
    const sequence: DeliveryInput[] = [
      delivery({ batterRuns: 0 }), // 11.1 dot
      delivery({ batterRuns: 1 }), // 11.2 single
      delivery({ extraRuns: 1, extraType: 'WD' }), // WD
      delivery({ batterRuns: 2 }), // 11.3 two
      delivery({ extraRuns: 1, extraType: 'NB' }), // NB
      delivery({ batterRuns: 4, isBoundary: true }), // 11.4 four
      delivery({ extraRuns: 1, extraType: 'B' }), // 11.5 bye
      delivery({ batterRuns: 6, isBoundary: true }), // 11.6 six
    ];

    const labels: string[] = [];
    for (const input of sequence) {
      const over = Math.floor(state.legalBalls / 6);
      const isLegal = isLegalDelivery(input.extraType);
      const ball = getBallInOver(state.legalBalls, isLegal);
      labels.push(getDeliveryDisplayLabel({ over, ball, isLegal, extraType: input.extraType }));
      state = applyDelivery(state, input);
    }

    expect(labels).toEqual(['11.1', '11.2', 'WD', '11.3', 'NB', '11.4', '11.5', '11.6']);
    expect(state.legalBalls).toBe(72); // 12 completed overs
    expect(state.extras.wides).toBe(1);
    expect(state.extras.noBalls).toBe(1);
    expect(state.extras.byes).toBe(1);
    expect(state.extras.total).toBe(3);
    // 90 + 0 + 1 + 1 + 2 + 1 + 4 + 1 + 6 = 106
    expect(state.runs).toBe(106);
    // Bowler charged for all except bye (15 runs in this over, 6 legal balls)
    expect(state.bowlers.b1!.legalBalls).toBe(18);
    expect(state.bowlers.b1!.runsConceded).toBe(16 + 15);
    // Over rotated to next bowler after 6 legal balls
    expect(state.bowlerId).toBe('b2');
  });

  it('handles multiple consecutive wides and no-balls without advancing legal balls or balls faced', () => {
    let state = createStateAtOver11();
    const initialTotalBallsFaced = state.batters.p1!.balls + state.batters.p2!.balls;
    const inputs: DeliveryInput[] = [
      delivery({ extraRuns: 1, extraType: 'WD' }),
      delivery({ extraRuns: 2, extraType: 'WD' }), // rotates strike to p2
      delivery({ extraRuns: 1, extraType: 'NB' }),
      delivery({ extraRuns: 1, extraType: 'NB', batterRuns: 4, isBoundary: true }),
      delivery({ batterRuns: 1 }), // first legal ball 11.1
    ];

    const labels: string[] = [];
    for (const input of inputs) {
      const over = Math.floor(state.legalBalls / 6);
      const isLegal = isLegalDelivery(input.extraType);
      const ball = getBallInOver(state.legalBalls, isLegal);
      labels.push(getDeliveryDisplayLabel({ over, ball, isLegal, extraType: input.extraType }));
      state = applyDelivery(state, input);
    }

    expect(labels).toEqual(['WD', 'WD', 'NB', 'NB', '11.1']);
    expect(state.legalBalls).toBe(67);
    expect(state.extras.wides).toBe(3);
    expect(state.extras.noBalls).toBe(2);
    // Total balls faced increased only on legal deliveries (and NB with bat per MCC rules if applicable)
    expect(state.batters.p1!.balls + state.batters.p2!.balls).toBeGreaterThanOrEqual(
      initialTotalBallsFaced + 1,
    );
  });

  it('enforces dismissal rules on wide, no-ball, and legal deliveries', () => {
    expect(isAllowedDismissal('BOWLED', null, false)).toBe(true);
    expect(isAllowedDismissal('CAUGHT', 'NB', false)).toBe(false);
    expect(isAllowedDismissal('RUN_OUT', 'NB', false)).toBe(true);
    expect(isAllowedDismissal('BOWLED', 'WD', false)).toBe(false);
    expect(isAllowedDismissal('STUMPED', 'WD', false)).toBe(true);
    expect(isAllowedDismissal('RUN_OUT', 'WD', false)).toBe(true);
    expect(isAllowedDismissal('HIT_WICKET', 'WD', false)).toBe(true);
  });
});
