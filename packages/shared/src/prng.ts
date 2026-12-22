import type { DismissalType, ExtraType } from './index.js';
import type { DeliveryInput, InningsState } from './scoring.js';

export function hashSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createSeededRng(gameSeed: string, innings: number, deliveryIndex: number): () => number {
  let state = hashSeed(`${gameSeed}:${innings}:${deliveryIndex}`) || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 0x100000000;
  };
}

export interface DeliveryDescriptors {
  line: string;
  length: string;
  shot: string;
  region: string;
}

const LINES = ['outside off', 'on off stump', 'on middle', 'on leg', 'down leg'];
const LENGTHS = ['yorker', 'full', 'good length', 'back of a length', 'short'];
const SHOTS_ATTACK = ['cover drive', 'pull shot', 'slog sweep', 'straight drive', 'cut shot', 'flick'];
const SHOTS_DEFEND = ['forward defence', 'leave', 'dab', 'push'];
const REGIONS = ['deep cover', 'long on', 'deep midwicket', 'third man', 'fine leg', 'straight'];

export interface GeneratedDelivery {
  input: DeliveryInput;
  descriptors: DeliveryDescriptors;
}

export function generateNextDelivery(
  state: InningsState,
  batterRating: number,
  bowlerRating: number,
  rng: () => number,
  nextBowlerId?: string,
): GeneratedDelivery {
  const over = Math.floor(state.legalBalls / 6);
  const phase = over < 6 ? 'powerplay' : over < 15 ? 'middle' : 'death';
  const wicketsInHand = 10 - state.wickets;

  // Base weights: dot, 1, 2, 3, 4, 6, wide, noball, bye, legbye, wicket
  const weights = {
    dot: 32,
    one: 28,
    two: 8,
    three: 1.5,
    four: 12,
    six: 6,
    wide: 3,
    noball: 1.2,
    bye: 1,
    legbye: 2,
    wicket: 5.3,
  };

  const skillDiff = (batterRating - bowlerRating) / 100; // -0.7 to +0.7
  if (phase === 'powerplay') {
    weights.four *= 1.25;
    weights.dot *= 1.05;
  } else if (phase === 'death') {
    weights.six *= 1.5;
    weights.four *= 1.2;
    weights.wicket *= 1.35;
    weights.dot *= 0.75;
  }

  weights.four *= Math.max(0.6, 1 + skillDiff * 0.4);
  weights.six *= Math.max(0.5, 1 + skillDiff * 0.5);
  weights.wicket *= Math.max(0.6, 1 - skillDiff * 0.4) * (wicketsInHand <= 3 ? 1.2 : 1);

  if (state.isFreeHit) {
    weights.wicket = 0.5; // only run-out possible
  }

  const entries = Object.entries(weights);
  const total = entries.reduce((acc, [, w]) => acc + w, 0);
  let pick = rng() * total;
  let outcome = 'dot';
  for (const [k, w] of entries) {
    pick -= w;
    if (pick <= 0) {
      outcome = k;
      break;
    }
  }

  const pickArr = <T>(arr: T[]): T => arr[Math.floor(rng() * arr.length)]!;
  let batterRuns = 0;
  let extraRuns = 0;
  let extraType: ExtraType | null = null;
  let isBoundary = false;
  let isWicket = false;
  let dismissalType: DismissalType | null = null;
  let dismissedPlayerId: string | null = null;
  let fielderId: string | null = null;

  switch (outcome) {
    case 'dot':
      break;
    case 'one':
      batterRuns = 1;
      break;
    case 'two':
      batterRuns = 2;
      break;
    case 'three':
      batterRuns = 3;
      break;
    case 'four':
      batterRuns = 4;
      isBoundary = true;
      break;
    case 'six':
      batterRuns = 6;
      isBoundary = true;
      break;
    case 'wide':
      extraType = 'WD';
      extraRuns = rng() < 0.15 ? 2 : 1;
      break;
    case 'noball':
      extraType = 'NB';
      extraRuns = 1;
      batterRuns = rng() < 0.3 ? 4 : rng() < 0.6 ? 1 : 0;
      isBoundary = batterRuns === 4;
      break;
    case 'bye':
      extraType = 'B';
      extraRuns = rng() < 0.2 ? 4 : 1;
      isBoundary = extraRuns === 4;
      break;
    case 'legbye':
      extraType = 'LB';
      extraRuns = 1;
      break;
    case 'wicket': {
      isWicket = true;
      if (state.isFreeHit) {
        dismissalType = 'RUN_OUT';
        dismissedPlayerId = rng() < 0.5 ? state.strikerId : state.nonStrikerId;
      } else {
        const types: DismissalType[] = ['CAUGHT', 'BOWLED', 'LBW', 'RUN_OUT', 'STUMPED', 'HIT_WICKET'];
        const weightsW = [0.55, 0.2, 0.12, 0.08, 0.04, 0.01];
        let rW = rng();
        dismissalType = 'CAUGHT';
        for (let i = 0; i < types.length; i++) {
          rW -= weightsW[i]!;
          if (rW <= 0) {
            dismissalType = types[i]!;
            break;
          }
        }
        dismissedPlayerId =
          dismissalType === 'RUN_OUT' && rng() < 0.5 ? state.nonStrikerId : state.strikerId;
      }
      if (dismissalType === 'CAUGHT' || dismissalType === 'RUN_OUT' || dismissalType === 'STUMPED') {
        const bowlerIds = Object.keys(state.bowlers);
        fielderId = pickArr(bowlerIds);
      }
      break;
    }
  }

  const descriptors: DeliveryDescriptors = {
    line: extraType === 'WD' ? 'wide outside off' : pickArr(LINES),
    length: pickArr(LENGTHS),
    shot: batterRuns >= 4 ? pickArr(SHOTS_ATTACK) : pickArr(SHOTS_DEFEND),
    region: pickArr(REGIONS),
  };

  return {
    input: {
      batterRuns,
      extraRuns,
      extraType,
      isBoundary,
      isWicket,
      dismissalType,
      dismissedPlayerId,
      fielderId,
      nextBowlerId,
    },
    descriptors,
  };
}
