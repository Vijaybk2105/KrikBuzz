import { describe, it, expect } from 'vitest';
import { calculateRevisedDlsTarget, getResourcePercentage } from '../src/dls.js';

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
});
