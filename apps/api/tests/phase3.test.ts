import { describe, it, expect } from 'vitest';
import { getBucketForRuns, scorePredictionBucket } from '@krikbuzz/shared';

process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/test';
process.env.JWT_SECRET = 'test-secret-at-least-32-chars-long!!';
process.env.NODE_ENV = 'test';

const { localModerationCheck } = await import('../src/services/moderation.js');

describe('Phase 3: Predictions & Moderation', () => {
  it('scores prediction buckets accurately (exact=10, adjacent=5, else=0)', () => {
    expect(getBucketForRuns(0)).toBe('0-3');
    expect(getBucketForRuns(6)).toBe('4-6');
    expect(getBucketForRuns(9)).toBe('7-9');
    expect(getBucketForRuns(12)).toBe('10-12');
    expect(getBucketForRuns(18)).toBe('13+');

    expect(scorePredictionBucket('7-9', 8)).toBe(10);
    expect(scorePredictionBucket('7-9', 6)).toBe(5);
    expect(scorePredictionBucket('7-9', 10)).toBe(5);
    expect(scorePredictionBucket('0-3', 13)).toBe(0);
  });

  it('local moderation allows cricket banter and blocks abuse', () => {
    expect(localModerationCheck('he got murdered for 20 runs in that over!')).toBe(true);
    expect(localModerationCheck('What a killer yorker!')).toBe(true);
    expect(localModerationCheck('you are a f u c k i n g idiot')).toBe(false);
    expect(localModerationCheck('bhenchod kya bowling hai')).toBe(false);
  });
});
