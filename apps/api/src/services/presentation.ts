import type { InningsState } from '@krikbuzz/shared';
import { prisma } from '../db/prisma.js';
import { aiService } from './ai.js';
import { logger } from '../config/logger.js';

export async function generatePostMatchPresentation(gameId: string, matchId: string): Promise<void> {
  try {
    const existing = await prisma.postMatchPresentation.findUnique({ where: { gameId } });
    if (existing) return;

    const game = await prisma.game.findUnique({
      where: { id: gameId },
      include: {
        innings: {
          orderBy: { number: 'asc' },
          include: {
            battingTeam: true,
            bowlingTeam: true,
            deliveries: { orderBy: { seq: 'desc' }, take: 1 },
          },
        },
      },
    });

    if (!game || game.innings.length < 2) return;
    const inn1 = game.innings[0]!;
    const inn2 = game.innings[1]!;

    const state1 = inn1.deliveries[0]?.stateAfter as unknown as InningsState | undefined;
    const state2 = inn2.deliveries[0]?.stateAfter as unknown as InningsState | undefined;

    let winnerName = 'Match Tied';
    let winnerTeamId: string | null = null;
    let margin = 'Tied match';

    if (inn2.runs >= (inn2.target ?? inn1.runs + 1)) {
      winnerName = inn2.battingTeam.name;
      winnerTeamId = inn2.battingTeamId;
      margin = `${10 - inn2.wickets} wickets`;
    } else if (inn1.runs > inn2.runs) {
      winnerName = inn1.battingTeam.name;
      winnerTeamId = inn1.battingTeamId;
      margin = `${inn1.runs - inn2.runs} runs`;
    }

    const allBatters = [
      ...Object.values(state1?.batters ?? {}),
      ...Object.values(state2?.batters ?? {}),
    ].sort((a, b) => b.runs - a.runs);

    const allBowlers = [
      ...Object.values(state1?.bowlers ?? {}),
      ...Object.values(state2?.bowlers ?? {}),
    ].sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded);

    const topBatter = allBatters[0];
    const topBowler = allBowlers[0];

    const potmName =
      topBatter && topBatter.runs >= 45
        ? topBatter.name
        : topBowler?.name ?? topBatter?.name ?? 'Team Effort';
    const potmId =
      topBatter && topBatter.runs >= 45
        ? topBatter.id
        : topBowler?.id ?? topBatter?.id ?? null;
    const potmReason =
      topBatter && topBatter.runs >= 45
        ? `Scored ${topBatter.runs} runs off ${topBatter.balls} balls.`
        : topBowler
          ? `Took ${topBowler.wickets} wickets for ${topBowler.runsConceded} runs.`
          : 'Standout match contribution.';

    const summary = `${winnerName} defeated ${
      winnerTeamId === inn1.battingTeamId ? inn2.battingTeam.name : inn1.battingTeam.name
    } by ${margin}. (${inn1.battingTeam.shortName} ${inn1.runs}/${inn1.wickets} vs ${inn2.battingTeam.shortName} ${inn2.runs}/${inn2.wickets})`;

    const fallbackScript = [
      `1. Opening Summary: ${summary}`,
      `2. First Innings: ${inn1.battingTeam.name} posted ${inn1.runs}/${inn1.wickets}.`,
      `3. Top Batting: ${topBatter ? `${topBatter.name} (${topBatter.runs} off ${topBatter.balls})` : 'Balanced batting'}.`,
      `4. Top Bowling: ${topBowler ? `${topBowler.name} (${topBowler.wickets}/${topBowler.runsConceded})` : 'Disciplined bowling'}.`,
      `5. Player of the Match: ${potmName} — ${potmReason}`,
      `6. Closing: Thank you for joining the KrikBuzz Live presentation (Fictional simulation script).`,
    ].join('\n\n');

    let script = fallbackScript;
    const prompt = [
      'Write a concise, engaging cricket post-match presentation script using ONLY these facts.',
      'Label it clearly as a fictional broadcast script. Do NOT invent stats or quotes.',
      `Summary: ${summary}`,
      `Top Batter: ${topBatter ? `${topBatter.name} ${topBatter.runs}(${topBatter.balls})` : 'N/A'}`,
      `Top Bowler: ${topBowler ? `${topBowler.name} ${topBowler.wickets}/${topBowler.runsConceded}` : 'N/A'}`,
      `Player of the Match: ${potmName} (${potmReason})`,
    ].join('\n');

    const aiScript = await aiService.generateText(prompt, 'over_summary', 4000);
    if (aiScript) script = aiScript;

    await prisma.postMatchPresentation.create({
      data: {
        gameId,
        matchId,
        winnerTeamId,
        winnerName,
        margin,
        playerOfMatchId: potmId,
        playerOfMatchName: potmName,
        playerOfMatchReason: potmReason,
        summary,
        script,
        isFictionalScript: true,
        highlights: {
          topBatter: topBatter ? { name: topBatter.name, runs: topBatter.runs, balls: topBatter.balls } : null,
          topBowler: topBowler ? { name: topBowler.name, wickets: topBowler.wickets, runs: topBowler.runsConceded } : null,
          innings1: `${inn1.battingTeam.shortName} ${inn1.runs}/${inn1.wickets}`,
          innings2: `${inn2.battingTeam.shortName} ${inn2.runs}/${inn2.wickets}`,
        },
      },
    });
  } catch (err) {
    logger.error({ err, gameId }, 'Failed to generate post-match presentation');
  }
}
