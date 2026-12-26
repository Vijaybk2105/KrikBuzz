import { describe, it, expect } from 'vitest';
import { generateTemplateCommentary } from '../src/services/commentary.js';

const descriptors = {
  line: 'outside off',
  length: 'good length',
  shot: 'cover drive',
  region: 'deep cover',
};

describe('Commentary Direction (Bowler to Batter)', () => {
  it('always puts bowler first and batter second for runs, boundaries, extras, and wickets', () => {
    const base = {
      bowlerName: 'Jasprit Bumrah',
      strikerName: 'Virat Kohli',
      batterRuns: 0,
      extraRuns: 0,
      extraType: null,
      isBoundary: false,
      isWicket: false,
      dismissalType: null,
      dismissedPlayerName: null,
      fielderName: null,
      descriptors,
      seq: 1,
    };

    expect(generateTemplateCommentary(base).startsWith('Jasprit Bumrah to Virat Kohli,')).toBe(true);
    expect(generateTemplateCommentary({ ...base, batterRuns: 4, isBoundary: true }).startsWith('Jasprit Bumrah to Virat Kohli, FOUR!')).toBe(true);
    expect(generateTemplateCommentary({ ...base, batterRuns: 6, isBoundary: true }).startsWith('Jasprit Bumrah to Virat Kohli,')).toBe(true);
    expect(generateTemplateCommentary({ ...base, extraType: 'WD', extraRuns: 1 }).startsWith('Jasprit Bumrah to Virat Kohli, WIDE')).toBe(true);
    expect(generateTemplateCommentary({ ...base, extraType: 'NB', extraRuns: 1, batterRuns: 4 }).startsWith('Jasprit Bumrah to Virat Kohli, NO BALL!')).toBe(true);
    expect(
      generateTemplateCommentary({
        ...base,
        isWicket: true,
        dismissalType: 'BOWLED',
        dismissedPlayerName: 'Virat Kohli',
      }).startsWith('Jasprit Bumrah to Virat Kohli, BOWLED!'),
    ).toBe(true);
  });
});
