import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { prisma } from './prisma.js';
import { logger } from '../config/logger.js';
import { IPL_TEAMS } from './iplSquads.js';

export async function seedDatabase(): Promise<void> {
  const adminEmail = env.ADMIN_EMAIL.toLowerCase();
  const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 10);
    await prisma.user.create({
      data: {
        name: 'KrikBuzz Admin',
        email: adminEmail,
        passwordHash,
        role: 'ADMIN',
      },
    });
    logger.info({ email: adminEmail }, 'Seeded admin user');
  }

  for (const teamData of IPL_TEAMS) {
    const existingTeam = await prisma.team.findUnique({
      where: { name: teamData.name },
      include: { coachingStaff: true, players: true },
    });

    if (!existingTeam) {
      await prisma.team.create({
        data: {
          name: teamData.name,
          shortName: teamData.shortName,
          color: teamData.color,
          players: {
            create: teamData.players.map((p) => ({
              name: p.name,
              role: p.role,
              battingRating: p.battingRating,
              bowlingRating: p.bowlingRating,
              jerseyNumber: p.jerseyNumber,
              battingStyle: p.battingStyle,
              bowlingStyle: p.bowlingStyle,
              nationality: p.nationality,
              isCaptain: Boolean(p.isCaptain),
              isViceCaptain: Boolean(p.isViceCaptain),
              isWicketkeeper: Boolean(p.isWicketkeeper),
              isSubstitute: false,
            })),
          },
          coachingStaff: {
            create: teamData.coachingStaff.map((s) => ({
              name: s.name,
              role: s.role,
              bio: s.bio,
            })),
          },
        },
      });
      logger.info({ team: teamData.name }, 'Seeded IPL team');
    } else if (existingTeam.coachingStaff.length === 0) {
      await prisma.coachingStaff.createMany({
        data: teamData.coachingStaff.map((s) => ({
          teamId: existingTeam.id,
          name: s.name,
          role: s.role,
          bio: s.bio,
        })),
      });
    }
  }

  const allTeams = await prisma.team.findMany();
  const teamByName = new Map(allTeams.map((t) => [t.name, t.id]));

  const demoMatches = [
    {
      id: 'demo',
      title: 'Royal Challengers Bengaluru vs Chennai Super Kings',
      venue: 'M. Chinnaswamy Stadium, Bengaluru',
      seriesName: 'IPL 2025 Simulation Series',
      team1Id: teamByName.get('Royal Challengers Bengaluru') ?? null,
      team2Id: teamByName.get('Chennai Super Kings') ?? null,
    },
    {
      id: 'demo-2',
      title: 'Mumbai Indians vs Kolkata Knight Riders',
      venue: 'Wankhede Stadium, Mumbai',
      seriesName: 'IPL 2025 Simulation Series',
      team1Id: teamByName.get('Mumbai Indians') ?? null,
      team2Id: teamByName.get('Kolkata Knight Riders') ?? null,
    },
  ];

  for (const m of demoMatches) {
    const existingMatch = await prisma.match.findUnique({ where: { id: m.id } });
    if (!existingMatch) {
      await prisma.match.create({
        data: {
          id: m.id,
          title: m.title,
          status: 'LIVE',
          seriesName: m.seriesName,
          venue: m.venue,
          isDemo: true,
          team1Id: m.team1Id,
          team2Id: m.team2Id,
          lastSeq: 0n,
        },
      });
      logger.info({ matchId: m.id }, 'Seeded IPL simulation match');
    } else {
      await prisma.match.update({
        where: { id: m.id },
        data: {
          title: m.title,
          venue: m.venue,
          seriesName: m.seriesName,
          team1Id: m.team1Id,
          team2Id: m.team2Id,
          isDemo: true,
        },
      });
    }
  }
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('seed.ts')) {
  seedDatabase()
    .then(() => {
      logger.info('Database seed complete');
      process.exit(0);
    })
    .catch((err) => {
      logger.error({ err }, 'Database seed failed');
      process.exit(1);
    });
}
