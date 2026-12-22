import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { prisma } from './prisma.js';
import { logger } from '../config/logger.js';

const FICTIONAL_TEAMS = [
  {
    name: 'Aurelia Strikers',
    shortName: 'AST',
    color: '#0EA5E9',
    players: [
      { name: 'Rohan Varma', role: 'BATTER', battingRating: 88, bowlingRating: 25 },
      { name: 'Karan Mehta', role: 'WICKET_KEEPER', battingRating: 84, bowlingRating: 15 },
      { name: 'Siddharth Rao', role: 'BATTER', battingRating: 86, bowlingRating: 30 },
      { name: 'Arjun Nair', role: 'BATTER', battingRating: 82, bowlingRating: 20 },
      { name: 'Devansh Kulkarni', role: 'ALL_ROUNDER', battingRating: 78, bowlingRating: 74 },
      { name: 'Kabir Sen', role: 'ALL_ROUNDER', battingRating: 75, bowlingRating: 78 },
      { name: 'Pranav Joshi', role: 'ALL_ROUNDER', battingRating: 70, bowlingRating: 80 },
      { name: 'Vikramaditya Gill', role: 'BOWLER', battingRating: 45, bowlingRating: 86 },
      { name: 'Nikhil Chawla', role: 'BOWLER', battingRating: 35, bowlingRating: 88 },
      { name: 'Tarun Deshmukh', role: 'BOWLER', battingRating: 30, bowlingRating: 85 },
      { name: 'Ishaan Bhatia', role: 'BOWLER', battingRating: 25, bowlingRating: 89 },
    ],
  },
  {
    name: 'Zephyr Titans',
    shortName: 'ZPT',
    color: '#F59E0B',
    players: [
      { name: 'Aarav Khanna', role: 'BATTER', battingRating: 87, bowlingRating: 20 },
      { name: 'Neeraj Kapoor', role: 'BATTER', battingRating: 85, bowlingRating: 25 },
      { name: 'Vivaan Iyer', role: 'WICKET_KEEPER', battingRating: 83, bowlingRating: 15 },
      { name: 'Manish Tiwari', role: 'BATTER', battingRating: 81, bowlingRating: 30 },
      { name: 'Harshvardhan Roy', role: 'ALL_ROUNDER', battingRating: 77, bowlingRating: 76 },
      { name: 'Rishi Malhotra', role: 'ALL_ROUNDER', battingRating: 74, bowlingRating: 79 },
      { name: 'Saurabh Verma', role: 'ALL_ROUNDER', battingRating: 68, bowlingRating: 82 },
      { name: 'Anirudh Menon', role: 'BOWLER', battingRating: 42, bowlingRating: 85 },
      { name: 'Deepak Choudhary', role: 'BOWLER', battingRating: 36, bowlingRating: 87 },
      { name: 'Yashwant Patil', role: 'BOWLER', battingRating: 28, bowlingRating: 86 },
      { name: 'Kunal Sengupta', role: 'BOWLER', battingRating: 22, bowlingRating: 90 },
    ],
  },
] as const;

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

  for (const teamData of FICTIONAL_TEAMS) {
    const existingTeam = await prisma.team.findUnique({ where: { name: teamData.name } });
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
            })),
          },
        },
      });
      logger.info({ team: teamData.name }, 'Seeded fictional team');
    }
  }

  const existingMatch = await prisma.match.findUnique({ where: { id: 'demo' } });
  if (!existingMatch) {
    await prisma.match.create({
      data: {
        id: 'demo',
        title: 'Aurelia Strikers vs Zephyr Titans',
        status: 'LIVE',
        lastSeq: 0n,
      },
    });
    logger.info('Seeded demo match');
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
