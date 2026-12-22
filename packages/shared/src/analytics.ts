import { applyDelivery, type InningsState } from './scoring.js';
import { createSeededRng, generateNextDelivery } from './prng.js';

export type PulseState = 'batting_dominated' | 'bowling_dominated' | 'balanced' | 'shifting_rapidly';

export interface PulseResult {
  value: number;
  state: PulseState;
}

export function computeMatchPulse(
  recentBalls: Array<{ totalRuns: number; isWicket: boolean }>,
): PulseResult {
  if (recentBalls.length === 0) return { value: 0, state: 'balanced' };
  const alpha = 2 / (18 + 1);
  let ewa = 0;
  let prevEwa = 0;
  const slice = recentBalls.slice(-18);
  slice.forEach((b, idx) => {
    const impact = b.totalRuns - 1.35 - (b.isWicket ? 6 : 0);
    if (idx === slice.length - 6) prevEwa = ewa;
    ewa = alpha * impact + (1 - alpha) * ewa;
  });

  const delta6 = Math.abs(ewa - prevEwa);
  let state: PulseState = 'balanced';
  if (delta6 >= 1.5) state = 'shifting_rapidly';
  else if (ewa >= 0.8) state = 'batting_dominated';
  else if (ewa <= -0.8) state = 'bowling_dominated';

  return { value: Number(ewa.toFixed(2)), state };
}

export interface WinProbResult {
  battingWinPct: number;
  bowlingWinPct: number;
  uncertaintyBand: number;
  factors: string[];
  label: string;
}

export function computeWinProbability(state: InningsState, rollouts = 2000): WinProbResult {
  if (state.isComplete && state.number === 2 && state.target !== null) {
    const won = state.runs >= state.target;
    return {
      battingWinPct: won ? 100 : 0,
      bowlingWinPct: won ? 0 : 100,
      uncertaintyBand: 0,
      factors: ['Match complete'],
      label: 'Experimental model-based estimate, not a guaranteed prediction. Uses the same model that drives the simulation.',
    };
  }

  let battingWins = 0;
  const rng = createSeededRng('winprob', state.number, state.legalBalls);

  for (let i = 0; i < rollouts; i++) {
    let sim = state;
    let safety = 0;
    while (!sim.isComplete && safety < 150) {
      safety++;
      const { input } = generateNextDelivery(sim, 75, 75, rng);
      sim = applyDelivery(sim, input);
    }

    if (sim.number === 2 && sim.target !== null) {
      if (sim.runs >= sim.target) battingWins += 1;
      else if (sim.runs === sim.target - 1) battingWins += 0.5;
    } else {
      // First innings: compare against par 165
      if (sim.runs >= 165) battingWins += 1;
      else if (sim.runs === 164) battingWins += 0.5;
    }
  }

  const battingWinPct = Number(((battingWins / rollouts) * 100).toFixed(1));
  const bowlingWinPct = Number((100 - battingWinPct).toFixed(1));
  const ballsLeft = Math.max(0, state.maxOvers * 6 - state.legalBalls);
  const uncertaintyBand = Number((2 + (ballsLeft / 120) * 12).toFixed(1));

  const factors: string[] = [
    `${ballsLeft} balls remaining`,
    `${10 - state.wickets} wickets in hand`,
  ];
  if (state.target !== null) {
    factors.push(`${Math.max(0, state.target - state.runs)} runs needed`);
  }

  return {
    battingWinPct,
    bowlingWinPct,
    uncertaintyBand,
    factors,
    label: 'Experimental model-based estimate, not a guaranteed prediction. Uses the same model that drives the simulation.',
  };
}
