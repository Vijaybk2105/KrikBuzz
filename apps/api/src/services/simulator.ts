import crypto from 'node:crypto';
import {
  applyDelivery,
  createSeededRng,
  formatDismissalLine,
  formatOvers,
  generateNextDelivery,
  getBallInOver,
  getDeliveryDisplayLabel,
  isBowlerWicket,
  isLegalDelivery,
  type Ball,
  type InningsState,
} from '@krikbuzz/shared';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { prisma } from '../db/prisma.js';
import { eventBus } from '../events/eventBus.js';
import { generateTemplateCommentary } from './commentary.js';
import { generatePostMatchPresentation } from './presentation.js';
import { generateInningsSummary } from './inningsSummary.js';
import { sendWicketPush } from './push.js';

const LEASE_TTL_MS = 10_000;
const MAX_RETRIES = 5;
const DEGRADED_PROBE_MS = 15_000;

export class MatchSimulator {
  private readonly matchId: string;
  private readonly holderId = crypto.randomUUID();

  constructor(matchId = 'demo') {
    this.matchId = matchId;
  }
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  private inFlight = false;
  private degraded = false;
  private consecutiveFailures = 0;
  private lastSeq = 0;
  private lastBallAt: string | null = null;

  private currentGameId: string | null = null;
  private currentCycle = 1;
  private currentSeed = '';
  private currentInningsId: string | null = null;
  private deliveryIndex = 0;
  private state: InningsState | null = null;
  private playerNames = new Map<string, string>();
  private playerRatings = new Map<string, { bat: number; bowl: number }>();

  getStatus() {
    return {
      running: this.running,
      degraded: this.degraded,
      lastSeq: this.lastSeq,
      lastBallAt: this.lastBallAt,
    };
  }

  async start(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      await this.recoverOrInit();
    } catch (err) {
      this.consecutiveFailures += 1;
      this.degraded = true;
      logger.error(
        {
          operation: 'simulator_start',
          matchId: this.matchId,
          attempt: this.consecutiveFailures,
          errorName: (err as Error).name,
          errorCode: (err as { code?: string }).code,
          message: (err as Error).message,
        },
        'Simulator initial recovery failed; entering degraded probe mode',
      );
    }
    this.scheduleNext(0);
    logger.info({ holderId: this.holderId, matchId: this.matchId }, 'Simulator started');
  }

  async stop(): Promise<void> {
    this.running = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    await this.releaseLease();
    logger.info({ holderId: this.holderId }, 'Simulator stopped');
  }

  async reset(): Promise<{ status: string; lastSeq: number }> {
    await this.acquireOrRenewLease();
    await this.startNewGame();
    return { status: this.running ? 'running' : 'stopped', lastSeq: this.lastSeq };
  }

  applyDlsOverride(revisedMaxOvers: number, revisedTarget: number | null): void {
    if (!this.state) return;
    const isComplete =
      this.state.isComplete ||
      this.state.legalBalls >= revisedMaxOvers * 6 ||
      (revisedTarget !== null && this.state.runs >= revisedTarget);
    this.state = {
      ...this.state,
      maxOvers: revisedMaxOvers,
      target: revisedTarget ?? this.state.target,
      isComplete,
    };
  }

  private scheduleNext(delayMs: number) {
    if (!this.running || this.timer) return;
    this.timer = setTimeout(async () => {
      this.timer = null;
      if (!this.running || this.inFlight) return;
      this.inFlight = true;
      const started = Date.now();
      let nextDelay = env.TICK_MS;

      try {
        if (this.consecutiveFailures > 0) {
          await this.recoverOrInit();
        }
        await this.tick();
        if (this.degraded || this.consecutiveFailures > 0) {
          logger.info(
            { operation: 'simulator_recovery', matchId: this.matchId, previousFailures: this.consecutiveFailures },
            'Simulator recovered and resumed normal ticks',
          );
        }
        this.consecutiveFailures = 0;
        this.degraded = false;
        const elapsed = Date.now() - started;
        nextDelay = Math.max(10, env.TICK_MS - elapsed);
      } catch (err) {
        this.consecutiveFailures += 1;
        if (this.consecutiveFailures >= MAX_RETRIES) {
          this.degraded = true;
          nextDelay = DEGRADED_PROBE_MS;
        } else {
          const base = Math.min(DEGRADED_PROBE_MS, 500 * Math.pow(2, this.consecutiveFailures - 1));
          const jitter = Math.floor(Math.random() * 300);
          nextDelay = base + jitter;
        }
        const e = err as { name?: string; code?: string; message?: string; cause?: { message?: string } };
        logger.error(
          {
            operation: 'simulator_tick',
            matchId: this.matchId,
            attempt: this.consecutiveFailures,
            delayMs: nextDelay,
            degraded: this.degraded,
            errorName: e.name,
            errorCode: e.code,
            message: e.message,
            cause: e.cause?.message,
          },
          'Simulator tick error',
        );
      } finally {
        this.inFlight = false;
      }

      if (this.running) {
        this.scheduleNext(nextDelay);
      }
    }, delayMs);
  }

  private async acquireOrRenewLease(): Promise<boolean> {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + LEASE_TTL_MS);

    const existing = await prisma.simulatorLease.findUnique({
      where: { matchId: this.matchId },
    });

    if (!existing) {
      try {
        await prisma.simulatorLease.create({
          data: { matchId: this.matchId, holderId: this.holderId, expiresAt },
        });
        return true;
      } catch {
        return false;
      }
    }

    if (existing.holderId === this.holderId || existing.expiresAt < now) {
      const updated = await prisma.simulatorLease.updateMany({
        where: {
          matchId: this.matchId,
          OR: [{ holderId: this.holderId }, { expiresAt: { lt: now } }],
        },
        data: { holderId: this.holderId, expiresAt },
      });
      return updated.count > 0;
    }

    return false;
  }

  private async releaseLease(): Promise<void> {
    try {
      await prisma.simulatorLease.deleteMany({
        where: { matchId: this.matchId, holderId: this.holderId },
      });
    } catch (err) {
      logger.warn({ err }, 'Failed to release simulator lease');
    }
  }

  private async loadPlayers(): Promise<{
    teams: Array<{ id: string; name: string; players: Array<{ id: string; name: string; battingRating: number; bowlingRating: number }> }>;
  }> {
    const match = await prisma.match.findUnique({
      where: { id: this.matchId },
      select: { team1Id: true, team2Id: true },
    });
    const teamIds = [match?.team1Id, match?.team2Id].filter((id): id is string => Boolean(id));
    const teams = await prisma.team.findMany({
      where: teamIds.length === 2 ? { id: { in: teamIds } } : undefined,
      include: { players: true },
      orderBy: { name: 'asc' },
    });
    this.playerNames.clear();
    this.playerRatings.clear();
    for (const t of teams) {
      for (const p of t.players) {
        this.playerNames.set(p.id, p.name);
        this.playerRatings.set(p.id, { bat: p.battingRating, bowl: p.bowlingRating });
      }
    }
    return { teams };
  }

  private async recoverOrInit(): Promise<void> {
    const match = await prisma.match.findUnique({ where: { id: this.matchId } });
    if (!match) return;
    this.lastSeq = Number(match.lastSeq);
    await this.loadPlayers();

    if (match.currentGameId) {
      const game = await prisma.game.findUnique({
        where: { id: match.currentGameId },
        include: {
          innings: {
            orderBy: { number: 'asc' },
            include: { deliveries: { orderBy: { seq: 'asc' } } },
          },
        },
      });
      if (game && game.status === 'LIVE' && game.innings.length > 0) {
        this.currentGameId = game.id;
        this.currentCycle = game.cycle;
        this.currentSeed = game.seed;
        const activeInnings = game.innings[game.innings.length - 1]!;
        this.currentInningsId = activeInnings.id;
        this.deliveryIndex = activeInnings.deliveries.length;
        const lastDelivery = activeInnings.deliveries[activeInnings.deliveries.length - 1];
        if (lastDelivery) {
          this.state = lastDelivery.stateAfter as unknown as InningsState;
          this.lastBallAt = lastDelivery.createdAt.toISOString();
          const intr = await prisma.matchInterruption.findFirst({
            where: {
              matchId: this.matchId,
              gameId: game.id,
              innings: activeInnings.number,
              oversLost: { gt: 0 },
            },
            orderBy: { createdAt: 'desc' },
          });
          if (intr) {
            const revisedMaxOvers = Math.max(5, 20 - intr.oversLost);
            this.applyDlsOverride(revisedMaxOvers, intr.revisedTarget);
          }
          return;
        }
      }
    }

    await this.startNewGame();
  }

  private async startNewGame(): Promise<void> {
    const { teams } = await this.loadPlayers();
    if (teams.length < 2) {
      throw new Error('Need at least 2 seeded teams to start a game');
    }
    const teamA = teams[0]!;
    const teamB = teams[1]!;

    const lastGame = await prisma.game.findFirst({
      where: { matchId: this.matchId },
      orderBy: { cycle: 'desc' },
    });
    const cycle = (lastGame?.cycle ?? 0) + 1;
    const seed = crypto.randomUUID();

    const game = await prisma.game.create({
      data: {
        matchId: this.matchId,
        cycle,
        seed,
        status: 'LIVE',
      },
    });

    await prisma.match.update({
      where: { id: this.matchId },
      data: { currentGameId: game.id },
    });

    this.currentGameId = game.id;
    this.currentCycle = cycle;
    this.currentSeed = seed;

    await this.startInnings(1, teamA, teamB, null);
  }

  private async startInnings(
    number: 1 | 2,
    battingTeam: { id: string; players: Array<{ id: string; name: string }> },
    bowlingTeam: { id: string; players: Array<{ id: string; name: string }> },
    target: number | null,
  ): Promise<void> {
    if (!this.currentGameId) throw new Error('No currentGameId');

    const innings = await prisma.innings.create({
      data: {
        gameId: this.currentGameId,
        number,
        battingTeamId: battingTeam.id,
        bowlingTeamId: bowlingTeam.id,
        target,
      },
    });

    await prisma.overWindow.create({
      data: { inningsId: innings.id, over: 0, status: 'OPEN' },
    });

    const batters: InningsState['batters'] = {};
    for (const p of battingTeam.players) {
      batters[p.id] = {
        id: p.id,
        name: p.name,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        isOut: false,
        dismissalText: null,
      };
    }

    const bowlers: InningsState['bowlers'] = {};
    const bowlingOrder = bowlingTeam.players.slice(6, 11); // 5 main bowlers
    for (const p of bowlingOrder) {
      bowlers[p.id] = {
        id: p.id,
        name: p.name,
        legalBalls: 0,
        maidens: 0,
        runsConceded: 0,
        wickets: 0,
        overRunsCharged: 0,
      };
    }

    this.currentInningsId = innings.id;
    this.deliveryIndex = 0;
    this.state = {
      number,
      battingTeamId: battingTeam.id,
      bowlingTeamId: bowlingTeam.id,
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, total: 0 },
      target,
      maxOvers: 20,
      strikerId: battingTeam.players[0]!.id,
      nonStrikerId: battingTeam.players[1]!.id,
      bowlerId: bowlingOrder[0]!.id,
      lastOverBowlerId: null,
      isFreeHit: false,
      isComplete: false,
      battingOrder: battingTeam.players.map((p) => p.id),
      nextBatterIndex: 2,
      batters,
      bowlers,
    };
  }

  private async tick(): Promise<void> {
    const hasLease = await this.acquireOrRenewLease();
    if (!hasLease) return;

    const activeInterruption = await prisma.matchInterruption.findFirst({
      where: { matchId: this.matchId, isActive: true },
      select: { id: true },
    });
    if (activeInterruption) return;

    if (!this.state || !this.currentInningsId || !this.currentGameId) {
      await this.recoverOrInit();
      return;
    }

    if (this.state.isComplete) {
      if (this.state.number === 1) {
        const { teams } = await this.loadPlayers();
        const teamA = teams[0]!;
        const teamB = teams[1]!;
        eventBus.publish({ type: 'innings_complete', matchId: this.matchId, payload: { innings: 1, runs: this.state.runs } });
        void generateInningsSummary(this.currentGameId, this.matchId, 1, this.lastSeq);
        await this.startInnings(2, teamB, teamA, this.state.runs + 1);
      } else {
        const completedGameId = this.currentGameId;
        await prisma.game.update({
          where: { id: completedGameId },
          data: { status: 'COMPLETED' },
        });
        eventBus.publish({ type: 'match_complete', matchId: this.matchId, payload: { gameId: completedGameId } });
        void generateInningsSummary(completedGameId, this.matchId, 2, this.lastSeq);
        void generatePostMatchPresentation(completedGameId, this.matchId);
        await this.startNewGame();
      }
      return;
    }

    const prevState = this.state;
    if (prevState.legalBalls >= prevState.maxOvers * 6) {
      this.state = { ...prevState, isComplete: true };
      return;
    }
    const over = Math.floor(prevState.legalBalls / 6);
    const bowlerIds = Object.keys(prevState.bowlers).filter((id) => id !== prevState.bowlerId);
    const rng = createSeededRng(this.currentSeed, prevState.number, this.deliveryIndex);
    const nextBowlerId = bowlerIds[Math.floor(rng() * bowlerIds.length)] ?? prevState.bowlerId;

    const batRating = this.playerRatings.get(prevState.strikerId)?.bat ?? 75;
    const bowlRating = this.playerRatings.get(prevState.bowlerId)?.bowl ?? 75;
    const { input, descriptors } = generateNextDelivery(prevState, batRating, bowlRating, rng, nextBowlerId);
    const nextState = applyDelivery(prevState, input);

    const isLegal = isLegalDelivery(input.extraType);
    const ballInOver = getBallInOver(prevState.legalBalls, isLegal);
    const displayLabel = getDeliveryDisplayLabel({
      over,
      ball: ballInOver,
      isLegal,
      extraType: input.extraType,
    });

    const strikerName = this.playerNames.get(prevState.strikerId) ?? 'Batter';
    const nonStrikerName = this.playerNames.get(prevState.nonStrikerId) ?? 'Non-Striker';
    const bowlerName = this.playerNames.get(prevState.bowlerId) ?? 'Bowler';
    const dismissedName = input.dismissedPlayerId ? (this.playerNames.get(input.dismissedPlayerId) ?? 'Batter') : null;
    const fielderName = input.fielderId ? (this.playerNames.get(input.fielderId) ?? 'Fielder') : null;

    const now = new Date();
    const committed = await prisma.$transaction(async (tx) => {
      const lease = await tx.simulatorLease.findUnique({ where: { matchId: this.matchId } });
      if (!lease || lease.holderId !== this.holderId) {
        return null;
      }

      // Idempotency guard: if a prior commit succeeded before a connection drop, do not duplicate
      const existingDelivery = await tx.delivery.findUnique({
        where: {
          inningsId_over_deliveryIndex: {
            inningsId: this.currentInningsId!,
            over,
            deliveryIndex: this.deliveryIndex,
          },
        },
      });
      if (existingDelivery) {
        return null;
      }

      const match = await tx.match.update({
        where: { id: this.matchId },
        data: { lastSeq: { increment: 1 } },
        select: { lastSeq: true },
      });
      const seq = Number(match.lastSeq);

      const commentary = generateTemplateCommentary({
        bowlerName,
        strikerName,
        batterRuns: input.batterRuns,
        extraRuns: input.extraRuns,
        extraType: input.extraType,
        isBoundary: input.isBoundary,
        isWicket: input.isWicket,
        dismissalType: input.dismissalType,
        dismissedPlayerName: dismissedName,
        fielderName,
        descriptors,
        seq,
      });

      await tx.delivery.create({
        data: {
          matchId: this.matchId,
          seq: BigInt(seq),
          inningsId: this.currentInningsId!,
          over,
          ball: ballInOver,
          deliveryIndex: this.deliveryIndex,
          strikerId: prevState.strikerId,
          nonStrikerId: prevState.nonStrikerId,
          bowlerId: prevState.bowlerId,
          batterRuns: input.batterRuns,
          extraRuns: input.extraRuns,
          extraType: input.extraType,
          totalRuns: input.batterRuns + input.extraRuns,
          isLegal: input.extraType !== 'WD' && input.extraType !== 'NB',
          isWicket: input.isWicket,
          dismissalType: input.dismissalType,
          dismissedPlayerId: input.dismissedPlayerId,
          fielderId: input.fielderId,
          isFreeHit: prevState.isFreeHit,
          line: descriptors.line,
          length: descriptors.length,
          shot: descriptors.shot,
          region: descriptors.region,
          commentary,
          commentarySource: 'TEMPLATE',
          stateAfter: nextState as object,
        },
      });

      await tx.innings.update({
        where: { id: this.currentInningsId! },
        data: {
          runs: nextState.runs,
          wickets: nextState.wickets,
          legalBalls: nextState.legalBalls,
        },
      });

      // Lock current over window on first ball of over
      await tx.overWindow.updateMany({
        where: { inningsId: this.currentInningsId!, over, status: 'OPEN' },
        data: { status: 'LOCKED', lockedAt: now },
      });

      // If over ended or innings ended, open next over window if applicable
      if (ballInOver === 6 && !nextState.isComplete && over + 1 < nextState.maxOvers) {
        await tx.overWindow.upsert({
          where: { inningsId_over: { inningsId: this.currentInningsId!, over: over + 1 } },
          create: { inningsId: this.currentInningsId!, over: over + 1, status: 'OPEN' },
          update: {},
        });
      }

      const ballPayload: Ball = {
        seq,
        matchId: this.matchId,
        cycle: this.currentCycle,
        innings: nextState.number,
        over,
        ball: ballInOver,
        displayLabel,
        striker: { id: prevState.strikerId, name: strikerName },
        nonStriker: { id: prevState.nonStrikerId, name: nonStrikerName },
        bowler: { id: prevState.bowlerId, name: bowlerName },
        batterRuns: input.batterRuns,
        extraRuns: input.extraRuns,
        extraType: input.extraType,
        totalRuns: input.batterRuns + input.extraRuns,
        isLegal: input.extraType !== 'WD' && input.extraType !== 'NB',
        isFreeHit: prevState.isFreeHit,
        wicket: input.isWicket && input.dismissalType && input.dismissedPlayerId
          ? {
              type: input.dismissalType,
              playerOut: { id: input.dismissedPlayerId, name: dismissedName ?? 'Batter' },
              fielder: input.fielderId ? { id: input.fielderId, name: fielderName ?? 'Fielder' } : null,
              isBowlerWicket: isBowlerWicket(input.dismissalType),
              description: formatDismissalLine({
                playerOutName: dismissedName ?? 'Batter',
                dismissalType: input.dismissalType,
                bowlerName,
                fielderName,
                bowlerId: prevState.bowlerId,
                fielderId: input.fielderId,
              }),
            }
          : null,
        commentary,
        score: {
          runs: nextState.runs,
          wickets: nextState.wickets,
          overs: formatOvers(nextState.legalBalls),
          target: nextState.target,
        },
        timestamp: now.toISOString(),
      };

      return ballPayload;
    });

    if (!committed) return;

    this.state = nextState;
    this.deliveryIndex += 1;
    this.lastSeq = committed.seq;
    this.lastBallAt = committed.timestamp;

    eventBus.publish({ type: 'ball', matchId: this.matchId, payload: committed });
    if (committed.wicket) {
      void sendWicketPush(this.matchId, {
        title: `WICKET! (${this.matchId})`,
        body: `${committed.wicket.playerOut.name} (${committed.wicket.type}) • ${committed.score.runs}/${committed.score.wickets} (${committed.score.overs})`,
        seq: committed.seq,
      });
    }
  }
}

class SimulatorManager {
  private readonly instances = new Map<string, MatchSimulator>([
    ['demo', new MatchSimulator('demo')],
    ['demo-2', new MatchSimulator('demo-2')],
  ]);

  get(matchId = 'demo'): MatchSimulator {
    let sim = this.instances.get(matchId);
    if (!sim) {
      sim = new MatchSimulator(matchId);
      this.instances.set(matchId, sim);
    }
    return sim;
  }

  async start(): Promise<void> {
    await Promise.all(Array.from(this.instances.values()).map((s) => s.start()));
  }

  async stop(): Promise<void> {
    await Promise.all(Array.from(this.instances.values()).map((s) => s.stop()));
  }

  getStatus() {
    return this.get('demo').getStatus();
  }

  getAllStatuses() {
    const out: Record<string, ReturnType<MatchSimulator['getStatus']>> = {};
    for (const [id, sim] of this.instances.entries()) {
      out[id] = sim.getStatus();
    }
    return out;
  }
}

export const simulator = new SimulatorManager();
