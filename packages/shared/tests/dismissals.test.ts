import { describe, it, expect } from 'vitest';
import {
  applyDelivery,
  formatDismissalLine,
  formatDismissalText,
  isBowlerWicket,
  type DeliveryInput,
  type InningsState,
} from '../src/scoring.js';

function baseState(): InningsState {
  return {
    number: 1,
    battingTeamId: 'team-a',
    bowlingTeamId: 'team-b',
    runs: 50,
    wickets: 0,
    legalBalls: 12,
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, total: 0 },
    target: null,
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
      p1: { id: 'p1', name: 'Batter Alpha', runs: 30, balls: 8, fours: 3, sixes: 1, isOut: false, dismissalText: null },
      p2: { id: 'p2', name: 'Batter Beta', runs: 20, balls: 4, fours: 2, sixes: 1, isOut: false, dismissalText: null },
      p3: { id: 'p3', name: 'Batter Gamma', runs: 0, balls: 0, fours: 0, sixes: 0, isOut: false, dismissalText: null },
      p4: { id: 'p4', name: 'Batter Delta', runs: 0, balls: 0, fours: 0, sixes: 0, isOut: false, dismissalText: null },
    },
    bowlers: {
      b1: { id: 'b1', name: 'Bowler One', legalBalls: 0, maidens: 0, runsConceded: 0, wickets: 0, overRunsCharged: 0 },
      b2: { id: 'b2', name: 'Bowler Two', legalBalls: 0, maidens: 0, runsConceded: 0, wickets: 0, overRunsCharged: 0 },
      f1: { id: 'f1', name: 'Fielder One', legalBalls: 0, maidens: 0, runsConceded: 0, wickets: 0, overRunsCharged: 0 },
    },
  };
}

function wicketBall(overrides: Partial<DeliveryInput>): DeliveryInput {
  return {
    batterRuns: 0,
    extraRuns: 0,
    extraType: null,
    isBoundary: false,
    isWicket: true,
    dismissalType: 'BOWLED',
    dismissedPlayerId: 'p1',
    fielderId: null,
    nextBowlerId: 'b2',
    ...overrides,
  };
}

describe('Cricket dismissal formatting & bowler attribution', () => {
  it('formats all 8 supported dismissal types accurately', () => {
    expect(formatDismissalLine({ playerOutName: 'Batter Alpha', dismissalType: 'BOWLED', bowlerName: 'Bowler One' }))
      .toBe('Batter Alpha b Bowler One');

    expect(formatDismissalLine({ playerOutName: 'Batter Alpha', dismissalType: 'CAUGHT', bowlerName: 'Bowler One', fielderName: 'Fielder One' }))
      .toBe('Batter Alpha c Fielder One b Bowler One');

    expect(formatDismissalLine({ playerOutName: 'Batter Alpha', dismissalType: 'CAUGHT_AND_BOWLED', bowlerName: 'Bowler One' }))
      .toBe('Batter Alpha c & b Bowler One');

    // CAUGHT where fielder === bowler auto-formats as c & b
    expect(formatDismissalLine({ playerOutName: 'Batter Alpha', dismissalType: 'CAUGHT', bowlerName: 'Bowler One', bowlerId: 'b1', fielderName: 'Bowler One', fielderId: 'b1' }))
      .toBe('Batter Alpha c & b Bowler One');

    expect(formatDismissalLine({ playerOutName: 'Batter Alpha', dismissalType: 'LBW', bowlerName: 'Bowler One' }))
      .toBe('Batter Alpha lbw b Bowler One');

    expect(formatDismissalLine({ playerOutName: 'Batter Alpha', dismissalType: 'RUN_OUT', fielderName: 'Fielder One' }))
      .toBe('Batter Alpha run out (Fielder One)');

    expect(formatDismissalLine({ playerOutName: 'Batter Alpha', dismissalType: 'RUN_OUT', fielderName: 'Fielder One', assistFielderName: 'Bowler One' }))
      .toBe('Batter Alpha run out (Fielder One / Bowler One)');

    expect(formatDismissalLine({ playerOutName: 'Batter Alpha', dismissalType: 'STUMPED', bowlerName: 'Bowler One', fielderName: 'Keeper One' }))
      .toBe('Batter Alpha st Keeper One b Bowler One');

    expect(formatDismissalLine({ playerOutName: 'Batter Alpha', dismissalType: 'HIT_WICKET', bowlerName: 'Bowler One' }))
      .toBe('Batter Alpha hit wicket b Bowler One');

    expect(formatDismissalLine({ playerOutName: 'Batter Alpha', dismissalType: 'RETIRED_OUT' }))
      .toBe('Batter Alpha retired out');
  });

  it('handles missing optional fielder/bowler gracefully without inventing names', () => {
    expect(formatDismissalText({ dismissalType: 'CAUGHT' })).toBe('caught');
    expect(formatDismissalText({ dismissalType: 'RUN_OUT' })).toBe('run out');
    expect(formatDismissalText({ dismissalType: 'STUMPED', bowlerName: 'Bowler One' })).toBe('st b Bowler One');
    expect(formatDismissalText({ dismissalType: 'BOWLED' })).toBe('bowled');
  });

  it('distinguishes bowler wickets from non-bowler dismissals', () => {
    expect(isBowlerWicket('BOWLED')).toBe(true);
    expect(isBowlerWicket('CAUGHT')).toBe(true);
    expect(isBowlerWicket('CAUGHT_AND_BOWLED')).toBe(true);
    expect(isBowlerWicket('LBW')).toBe(true);
    expect(isBowlerWicket('STUMPED')).toBe(true);
    expect(isBowlerWicket('HIT_WICKET')).toBe(true);
    expect(isBowlerWicket('RUN_OUT')).toBe(false);
    expect(isBowlerWicket('RETIRED_OUT')).toBe(false);
  });

  it('stores formatted dismissalText in applyDelivery and credits bowler wickets correctly', () => {
    const afterCaught = applyDelivery(
      baseState(),
      wicketBall({ dismissalType: 'CAUGHT', dismissedPlayerId: 'p1', fielderId: 'f1' }),
    );
    expect(afterCaught.batters.p1!.dismissalText).toBe('c Fielder One b Bowler One');
    expect(afterCaught.bowlers.b1!.wickets).toBe(1);
    expect(afterCaught.strikerId).toBe('p3');

    const afterRunOut = applyDelivery(
      baseState(),
      wicketBall({ dismissalType: 'RUN_OUT', dismissedPlayerId: 'p1', fielderId: 'f1' }),
    );
    expect(afterRunOut.batters.p1!.dismissalText).toBe('run out (Fielder One)');
    expect(afterRunOut.bowlers.b1!.wickets).toBe(0);
    expect(afterRunOut.strikerId).toBe('p3');
  });
});
