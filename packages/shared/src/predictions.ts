import type { PredictionBucket } from './index.js';

const BUCKETS: PredictionBucket[] = ['0-3', '4-6', '7-9', '10-12', '13+'];

export function getBucketForRuns(runs: number): PredictionBucket {
  if (runs <= 3) return '0-3';
  if (runs <= 6) return '4-6';
  if (runs <= 9) return '7-9';
  if (runs <= 12) return '10-12';
  return '13+';
}

export function scorePredictionBucket(predicted: PredictionBucket, actualRuns: number): number {
  const actualBucket = getBucketForRuns(actualRuns);
  if (predicted === actualBucket) return 10;
  const predIdx = BUCKETS.indexOf(predicted);
  const actualIdx = BUCKETS.indexOf(actualBucket);
  if (Math.abs(predIdx - actualIdx) === 1) return 5;
  return 0;
}
