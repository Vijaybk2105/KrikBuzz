import { formatDismissalLine, type DeliveryDescriptors, type DismissalType, type ExtraType } from '@krikbuzz/shared';

const RECENT_RING_SIZE = 12;
const recentIndices: number[] = [];

function pickVariant(variants: string[], seedIndex: number): string {
  for (let offset = 0; offset < variants.length; offset++) {
    const idx = (seedIndex + offset) % variants.length;
    if (!recentIndices.includes(idx)) {
      recentIndices.push(idx);
      if (recentIndices.length > RECENT_RING_SIZE) {
        recentIndices.shift();
      }
      return variants[idx]!;
    }
  }
  return variants[seedIndex % variants.length]!;
}

export interface CommentaryFacts {
  bowlerName: string;
  strikerName: string;
  batterRuns: number;
  extraRuns: number;
  extraType: ExtraType | null;
  isBoundary: boolean;
  isWicket: boolean;
  dismissalType: DismissalType | null;
  dismissedPlayerName: string | null;
  fielderName: string | null;
  descriptors: DeliveryDescriptors;
  seq: number;
}

export function generateTemplateCommentary(f: CommentaryFacts): string {
  const { bowlerName, strikerName, descriptors, seq } = f;

  if (f.isWicket && f.dismissalType && f.dismissedPlayerName) {
    const summary = formatDismissalLine({
      playerOutName: f.dismissedPlayerName,
      dismissalType: f.dismissalType,
      bowlerName,
      fielderName: f.fielderName,
    });
    switch (f.dismissalType) {
      case 'CAUGHT_AND_BOWLED':
        return `${bowlerName} to ${strikerName}, OUT! Caught and bowled! ${summary}.`;
      case 'CAUGHT':
        return `${bowlerName} to ${strikerName}, OUT! Caught by ${f.fielderName ?? 'the fielder'} at ${descriptors.region}! ${summary}.`;
      case 'BOWLED':
        return `${bowlerName} to ${strikerName}, BOWLED! ${descriptors.length} delivery ${descriptors.line} crashes into the stumps. ${summary}.`;
      case 'LBW':
        return `${bowlerName} to ${strikerName}, OUT! LBW! ${descriptors.length} ball ${descriptors.line} traps the batter in front. ${summary}.`;
      case 'RUN_OUT':
        return `${bowlerName} to ${strikerName}, RUN OUT! Direct work by ${f.fielderName ?? 'the fielder'}. ${summary}.`;
      case 'STUMPED':
        return `${bowlerName} to ${strikerName}, STUMPED! ${f.fielderName ?? 'The keeper'} whips the bails off in a flash. ${summary}.`;
      case 'HIT_WICKET':
        return `${bowlerName} to ${strikerName}, HIT WICKET! Steps back onto the stumps. ${summary}.`;
      case 'RETIRED_OUT':
        return `${bowlerName} to ${strikerName}, ${summary}.`;
    }
  }

  if (f.extraType === 'WD') {
    const runs = f.extraRuns;
    return `${bowlerName} to ${strikerName}, WIDE (${runs} run${runs > 1 ? 's' : ''}), ${descriptors.length} and ${descriptors.line}.`;
  }

  if (f.extraType === 'NB') {
    if (f.batterRuns > 0) {
      return `${bowlerName} to ${strikerName}, NO BALL! ${f.batterRuns} run${f.batterRuns > 1 ? 's' : ''} off the bat with a ${descriptors.shot} to ${descriptors.region}. Free hit coming up!`;
    }
    return `${bowlerName} to ${strikerName}, NO BALL! Overstepped, ${f.extraRuns} extra${f.extraRuns > 1 ? 's' : ''}. Free hit next!`;
  }

  if (f.extraType === 'B') {
    return `${bowlerName} to ${strikerName}, ${f.extraRuns} bye${f.extraRuns > 1 ? 's' : ''}, beats the batter ${descriptors.line}.`;
  }

  if (f.extraType === 'LB') {
    return `${bowlerName} to ${strikerName}, ${f.extraRuns} leg bye${f.extraRuns > 1 ? 's' : ''}, off the pads towards ${descriptors.region}.`;
  }

  if (f.batterRuns === 6) {
    const variants = [
      `${bowlerName} to ${strikerName}, SIX! Crushed with a ${descriptors.shot} over ${descriptors.region}!`,
      `${bowlerName} to ${strikerName}, MAXIMUM! ${descriptors.length} ${descriptors.line}, launched into ${descriptors.region} for SIX!`,
    ];
    return pickVariant(variants, seq);
  }

  if (f.batterRuns === 4) {
    const variants = [
      `${bowlerName} to ${strikerName}, FOUR! Crisp ${descriptors.shot} through ${descriptors.region}.`,
      `${bowlerName} to ${strikerName}, FOUR! ${descriptors.length} ${descriptors.line}, timed to perfection past ${descriptors.region}.`,
    ];
    return pickVariant(variants, seq);
  }

  if (f.batterRuns === 0) {
    const variants = [
      `${bowlerName} to ${strikerName}, no run. ${descriptors.length} ${descriptors.line}, ${descriptors.shot}.`,
      `${bowlerName} to ${strikerName}, dot ball. Tight ${descriptors.length} delivery ${descriptors.line}.`,
    ];
    return pickVariant(variants, seq);
  }

  return `${bowlerName} to ${strikerName}, ${f.batterRuns} run${f.batterRuns > 1 ? 's' : ''}, ${descriptors.shot} towards ${descriptors.region}.`;
}
