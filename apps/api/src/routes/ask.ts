import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { AskInputSchema, computeCRR, computeRRR, formatOvers, type InningsState } from '@krikbuzz/shared';
import { prisma } from '../db/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { aiService } from '../services/ai.js';

export const askRouter = Router();

const askLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.setHeader('Retry-After', '60');
    res.status(429).json({
      error: { code: 'RATE_LIMITED', message: 'Too many Ask requests, please try again later' },
    });
  },
});

const REFUSAL = "I don't have that information for this match.";

askRouter.post('/:id/ask', askLimiter, async (req, res, next) => {
  try {
    const matchId = String(req.params.id);
    const { question } = AskInputSchema.parse(req.body);

    const match = await prisma.match.findUnique({ where: { id: matchId } });
    if (!match || !match.currentGameId) {
      throw new AppError(404, 'MATCH_NOT_FOUND', 'Match not found');
    }

    const latestDelivery = await prisma.delivery.findFirst({
      where: { matchId },
      orderBy: { seq: 'desc' },
    });

    if (!latestDelivery) {
      res.status(200).json({ answer: REFUSAL, grounded: false, facts: {} });
      return;
    }

    const state = latestDelivery.stateAfter as unknown as InningsState;
    const crr = computeCRR(state.runs, state.legalBalls);
    const rrr = computeRRR(state.runs, state.target, state.legalBalls, state.maxOvers);
    const striker = state.batters[state.strikerId];
    const nonStriker = state.batters[state.nonStrikerId];
    const bowler = state.bowlers[state.bowlerId];

    const topBatter = Object.values(state.batters).sort((a, b) => b.runs - a.runs)[0];
    const topBowler = Object.values(state.bowlers).sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded)[0];

    const facts = {
      innings: state.number,
      score: `${state.runs}/${state.wickets}`,
      overs: formatOvers(state.legalBalls),
      target: state.target,
      runsNeeded: state.target ? Math.max(0, state.target - state.runs) : null,
      crr: crr ? Number(crr.toFixed(2)) : null,
      rrr: rrr ? Number(rrr.toFixed(2)) : null,
      striker: striker ? { name: striker.name, runs: striker.runs, balls: striker.balls } : null,
      nonStriker: nonStriker ? { name: nonStriker.name, runs: nonStriker.runs, balls: nonStriker.balls } : null,
      bowler: bowler ? { name: bowler.name, wickets: bowler.wickets, runs: bowler.runsConceded } : null,
      topScorer: topBatter ? { name: topBatter.name, runs: topBatter.runs, balls: topBatter.balls } : null,
      mostWickets: topBowler ? { name: topBowler.name, wickets: topBowler.wickets, runs: topBowler.runsConceded } : null,
    };

    const q = question.toLowerCase();

    // Deterministic intent router
    if (q.includes('score') && !q.includes('top')) {
      res.status(200).json({
        answer: `The current score is ${facts.score} in ${facts.overs} overs (Innings ${facts.innings}).`,
        grounded: true,
        facts,
      });
      return;
    }
    if (q.includes('target') || q.includes('runs needed') || q.includes('need')) {
      if (facts.target === null) {
        res.status(200).json({
          answer: 'This is the first innings, so no target has been set yet.',
          grounded: true,
          facts,
        });
        return;
      }
      res.status(200).json({
        answer: `The target is ${facts.target}. ${facts.runsNeeded} runs are needed.`,
        grounded: true,
        facts,
      });
      return;
    }
    if (q.includes('required rate') || q.includes('rrr')) {
      res.status(200).json({
        answer: facts.rrr !== null ? `The required run rate is ${facts.rrr}.` : 'Required run rate is not applicable right now.',
        grounded: true,
        facts,
      });
      return;
    }
    if (q.includes('top scorer') || q.includes('highest')) {
      res.status(200).json({
        answer: facts.topScorer
          ? `${facts.topScorer.name} is the top scorer with ${facts.topScorer.runs} off ${facts.topScorer.balls} balls.`
          : REFUSAL,
        grounded: Boolean(facts.topScorer),
        facts,
      });
      return;
    }
    if (q.includes('most wickets') || q.includes('best bowler')) {
      res.status(200).json({
        answer: facts.mostWickets
          ? `${facts.mostWickets.name} leads the bowling with ${facts.mostWickets.wickets} wickets for ${facts.mostWickets.runs} runs.`
          : REFUSAL,
        grounded: Boolean(facts.mostWickets),
        facts,
      });
      return;
    }
    if (q.includes('current batter') || q.includes('crease') || q.includes('batting')) {
      res.status(200).json({
        answer: facts.striker && facts.nonStriker
          ? `${facts.striker.name} (${facts.striker.runs} off ${facts.striker.balls}) and ${facts.nonStriker.name} (${facts.nonStriker.runs} off ${facts.nonStriker.balls}) are at the crease.`
          : REFUSAL,
        grounded: Boolean(facts.striker && facts.nonStriker),
        facts,
      });
      return;
    }

    // Gemini fallback with strict grounding
    const prompt = [
      'Answer the user question ONLY using the JSON facts below.',
      'If the question asks about history, real-world players, future predictions, or anything not in the facts, return {"answerable":false,"answer":""}.',
      'Return valid JSON: {"answerable":boolean,"answer":string}.',
      `Facts: ${JSON.stringify(facts)}`,
      `Question: ${JSON.stringify(question)}`,
    ].join('\n');

    const raw = await aiService.generateText(prompt, 'ask', 4000);
    if (!raw) {
      res.status(200).json({ answer: REFUSAL, grounded: false, facts });
      return;
    }

    try {
      const cleaned = raw.replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(cleaned) as { answerable?: boolean; answer?: string };
      if (!parsed.answerable || !parsed.answer) {
        res.status(200).json({ answer: REFUSAL, grounded: false, facts });
        return;
      }
      res.status(200).json({ answer: parsed.answer, grounded: true, facts });
    } catch {
      res.status(200).json({ answer: REFUSAL, grounded: false, facts });
    }
  } catch (err) {
    next(err);
  }
});
