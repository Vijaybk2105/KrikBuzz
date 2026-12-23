import type { InningsState } from '@krikbuzz/shared';
import { prisma } from '../db/prisma.js';
import { aiService } from './ai.js';
import { logger } from '../config/logger.js';

export async function generateInningsSummary(
  gameId: string,
  matchId: string,
  inningsNumber: number,
  seq: number,
): Promise<string[]> {
  try {
    const existing = await prisma.insight.findFirst({
      where: {
        gameId,
        type: 'OVER_SUMMARY',
        facts: { path: ['inningsNumber'], equals: inningsNumber },
      },
    });
    if (existing) {
      return (existing.facts as { highlights?: string[] }).highlights ?? [];
    }

    const innings = await prisma.innings.findUnique({
      where: { gameId_number: { gameId, number: inningsNumber } },
      include: {
        battingTeam: true,
        bowlingTeam: true,
        deliveries: { orderBy: { seq: 'desc' }, take: 1 },
      },
    });
    if (!innings) return [];

    const state = innings.deliveries[0]?.stateAfter as unknown as InningsState | undefined;
    const topBatter = Object.values(state?.batters ?? {}).sort((a, b) => b.runs - a.runs)[0];
    const topBowler = Object.values(state?.bowlers ?? {}).sort(
      (a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded,
    )[0];

    const fallback: [string, string, string] = [
      `${innings.battingTeam.name} finished Innings ${inningsNumber} at ${innings.runs}/${innings.wickets}.`,
      topBatter
        ? `${topBatter.name} led the batting with ${topBatter.runs} runs off ${topBatter.balls} balls (${topBatter.fours} fours, ${topBatter.sixes} sixes).`
        : `${innings.battingTeam.name} batted through ${Math.floor(innings.legalBalls / 6)}.${innings.legalBalls % 6} overs.`,
      topBowler
        ? `${topBowler.name} was the standout bowler for ${innings.bowlingTeam.name} with ${topBowler.wickets}/${topBowler.runsConceded}.`
        : `${innings.bowlingTeam.name} took ${innings.wickets} wickets.`,
    ];

    let highlights: string[] = fallback;
    const prompt = [
      'Generate EXACTLY 3 concise cricket innings highlights using ONLY the facts below.',
      'Return a JSON array of 3 strings. Do not invent any stats or events.',
      `Team: ${innings.battingTeam.name} ${innings.runs}/${innings.wickets} vs ${innings.bowlingTeam.name}`,
      `Top Batter: ${topBatter ? `${topBatter.name} ${topBatter.runs}(${topBatter.balls})` : 'N/A'}`,
      `Top Bowler: ${topBowler ? `${topBowler.name} ${topBowler.wickets}/${topBowler.runsConceded}` : 'N/A'}`,
    ].join('\n');

    const raw = await aiService.generateText(prompt, 'over_summary', 3500);
    if (raw) {
      try {
        const parsed = JSON.parse(raw.replace(/```json|```/g, '').trim()) as unknown;
        if (Array.isArray(parsed) && parsed.length === 3 && parsed.every((x) => typeof x === 'string')) {
          highlights = parsed;
        }
      } catch {
        // Use deterministic fallback
      }
    }

    await prisma.insight.create({
      data: {
        matchId,
        gameId,
        seq: BigInt(seq),
        type: 'OVER_SUMMARY',
        facts: { inningsNumber, highlights },
        text: highlights.join(' | '),
      },
    });

    return highlights;
  } catch (err) {
    logger.warn({ err, gameId, inningsNumber }, 'Failed to generate innings summary');
    return [];
  }
}
