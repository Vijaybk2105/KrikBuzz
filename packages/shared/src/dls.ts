/**
 * Demonstration T20 Resource-Percentage Lookup Table & DLS-Aware Target Calculator.
 * NOTE: This is an approximate demonstration model (not the official proprietary ICC DLS table).
 * Rows = overs remaining (20 down to 0), Columns = wickets lost (0 to 9).
 */
export const DLS_MODEL_VERSION = 'approx-t20-v1';
export const DLS_MIN_OVERS_FOR_RESULT = 5;

// Resource percentage remaining [oversRemaining][wicketsLost]
const T20_RESOURCE_TABLE: Record<number, readonly number[]> = {
  20: [100.0, 96.8, 92.4, 86.2, 78.1, 67.5, 54.8, 40.2, 25.4, 12.1],
  18: [92.6, 89.8, 86.0, 80.5, 73.2, 63.6, 52.0, 38.4, 24.5, 11.8],
  16: [84.7, 82.3, 79.0, 74.3, 67.9, 59.4, 48.9, 36.4, 23.5, 11.4],
  14: [76.2, 74.2, 71.5, 67.5, 62.1, 54.8, 45.5, 34.2, 22.3, 11.0],
  12: [67.0, 65.5, 63.3, 60.1, 55.6, 49.5, 41.6, 31.7, 21.0, 10.5],
  10: [57.2, 56.1, 54.4, 52.0, 48.5, 43.7, 37.2, 28.8, 19.5, 9.9],
  8: [46.8, 46.0, 44.8, 43.1, 40.6, 37.0, 32.1, 25.4, 17.6, 9.2],
  6: [35.8, 35.3, 34.5, 33.4, 31.8, 29.4, 26.0, 21.2, 15.2, 8.3],
  5: [30.1, 29.7, 29.1, 28.3, 27.1, 25.2, 22.6, 18.7, 13.7, 7.7],
  4: [24.3, 24.0, 23.6, 23.0, 22.1, 20.8, 18.9, 15.9, 12.0, 7.0],
  3: [18.4, 18.2, 17.9, 17.5, 17.0, 16.1, 14.8, 12.8, 10.0, 6.1],
  2: [12.4, 12.3, 12.1, 11.9, 11.6, 11.1, 10.4, 9.2, 7.5, 4.9],
  1: [6.3, 6.2, 6.2, 6.1, 6.0, 5.8, 5.5, 5.0, 4.3, 3.1],
  0: [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0],
};

export function getResourcePercentage(oversRemaining: number, wicketsLost: number): number {
  const clampedOvers = Math.max(0, Math.min(20, oversRemaining));
  const clampedWickets = Math.max(0, Math.min(9, Math.floor(wicketsLost)));

  const low = Math.floor(clampedOvers);
  const high = Math.ceil(clampedOvers);

  const lookup = (ov: number): number => {
    if (T20_RESOURCE_TABLE[ov]) return T20_RESOURCE_TABLE[ov]![clampedWickets]!;
    // Linearly interpolate between nearest even keys
    const lowerKey = Math.max(0, ov - 1);
    const upperKey = Math.min(20, ov + 1);
    const lVal = T20_RESOURCE_TABLE[lowerKey]?.[clampedWickets] ?? 0;
    const uVal = T20_RESOURCE_TABLE[upperKey]?.[clampedWickets] ?? 0;
    return (lVal + uVal) / 2;
  };

  if (low === high) return Number(lookup(low).toFixed(2));
  const frac = clampedOvers - low;
  const val = lookup(low) * (1 - frac) + lookup(high) * frac;
  return Number(val.toFixed(2));
}

export interface DlsCalculationInput {
  team1Runs: number;
  team1ResourcesUsed?: number; // default 100
  oversAvailableBefore: number;
  oversLost: number;
  wicketsLostAtInterruption: number;
  legalBallsBowledInInnings2: number;
}

export interface DlsCalculationResult {
  modelVersion: string;
  isApproximation: true;
  resourcesBefore: number;
  resourcesAfter: number;
  revisedMaxOvers: number;
  revisedTarget: number;
  isMatchAbandoned: boolean;
  reason: string | null;
}

export function calculateRevisedDlsTarget(input: DlsCalculationInput): DlsCalculationResult {
  const team1Res = input.team1ResourcesUsed ?? 100.0;
  const oversBowled = input.legalBallsBowledInInnings2 / 6;
  const oversRemBefore = Math.max(0, input.oversAvailableBefore - oversBowled);
  const revisedMaxOvers = Math.max(0, input.oversAvailableBefore - input.oversLost);

  if (revisedMaxOvers < DLS_MIN_OVERS_FOR_RESULT) {
    return {
      modelVersion: DLS_MODEL_VERSION,
      isApproximation: true,
      resourcesBefore: getResourcePercentage(oversRemBefore, input.wicketsLostAtInterruption),
      resourcesAfter: 0,
      revisedMaxOvers,
      revisedTarget: input.team1Runs + 1,
      isMatchAbandoned: true,
      reason: `Revised overs (${revisedMaxOvers}) below minimum ${DLS_MIN_OVERS_FOR_RESULT} overs required for a result.`,
    };
  }

  const resLost =
    getResourcePercentage(oversRemBefore, input.wicketsLostAtInterruption) -
    getResourcePercentage(Math.max(0, revisedMaxOvers - oversBowled), input.wicketsLostAtInterruption);

  const team2Resources = Math.max(1, 100.0 - Math.max(0, resLost));
  const parScore = Math.floor(input.team1Runs * (team2Resources / team1Res));
  const revisedTarget = parScore + 1;

  return {
    modelVersion: DLS_MODEL_VERSION,
    isApproximation: true,
    resourcesBefore: Number(getResourcePercentage(oversRemBefore, input.wicketsLostAtInterruption).toFixed(2)),
    resourcesAfter: Number(team2Resources.toFixed(2)),
    revisedMaxOvers,
    revisedTarget,
    isMatchAbandoned: false,
    reason: null,
  };
}
