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
  {
    name: 'Solstice Royals',
    shortName: 'SLR',
    color: '#10B981',
    players: [
      { name: 'Zayan Qureshi', role: 'BATTER', battingRating: 89, bowlingRating: 20 },
      { name: 'Reyansh Dubey', role: 'WICKET_KEEPER', battingRating: 84, bowlingRating: 15 },
      { name: 'Advait Deshpande', role: 'BATTER', battingRating: 85, bowlingRating: 25 },
      { name: 'Lakshya Bansal', role: 'BATTER', battingRating: 80, bowlingRating: 30 },
      { name: 'Omkar Sawant', role: 'ALL_ROUNDER', battingRating: 76, bowlingRating: 75 },
      { name: 'Naman Hegde', role: 'ALL_ROUNDER', battingRating: 73, bowlingRating: 78 },
      { name: 'Tushar Gokhale', role: 'ALL_ROUNDER', battingRating: 69, bowlingRating: 81 },
      { name: 'Raghavendra Rao', role: 'BOWLER', battingRating: 40, bowlingRating: 86 },
      { name: 'Chirag Solanki', role: 'BOWLER', battingRating: 34, bowlingRating: 88 },
      { name: 'bhavesh Jadeja', role: 'BOWLER', battingRating: 29, bowlingRating: 85 },
      { name: 'Mohit Awasthi', role: 'BOWLER', battingRating: 24, bowlingRating: 89 },
    ],
  },
  {
    name: 'Vortex Knights',
    shortName: 'VTK',
    color: '#8B5CF6',
    players: [
      { name: 'Kian Fernandez', role: 'BATTER', battingRating: 88, bowlingRating: 22 },
      { name: 'Shaurya Gill', role: 'BATTER', battingRating: 84, bowlingRating: 28 },
      { name: 'Dakshina Murthy', role: 'WICKET_KEEPER', battingRating: 82, bowlingRating: 15 },
      { name: 'Prithvi Chauhan', role: 'BATTER', battingRating: 80, bowlingRating: 25 },
      { name: 'Atharva Kulkarni', role: 'ALL_ROUNDER', battingRating: 77, bowlingRating: 75 },
      { name: 'Varun Bedi', role: 'ALL_ROUNDER', battingRating: 72, bowlingRating: 79 },
      { name: 'Samarth Joshi', role: 'ALL_ROUNDER', battingRating: 67, bowlingRating: 82 },
      { name: 'Nikhilashish Das', role: 'BOWLER', battingRating: 41, bowlingRating: 85 },
      { name: 'Harpreet Brar', role: 'BOWLER', battingRating: 35, bowlingRating: 87 },
      { name: 'Udayveer Singh', role: 'BOWLER', battingRating: 27, bowlingRating: 86 },
      { name: 'kartikeya Nair', role: 'BOWLER', battingRating: 21, bowlingRating: 90 },
    ],
  },
] as const;

const JERSEY_NUMBERS = [7, 18, 45, 10, 33, 99, 12, 24, 55, 77, 93];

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
            create: teamData.players.map((p, idx) => ({
              name: p.name,
              role: p.role,
              battingRating: p.battingRating,
              bowlingRating: p.bowlingRating,
              jerseyNumber: JERSEY_NUMBERS[idx] ?? idx + 1,
              battingStyle: idx % 3 === 0 ? 'Left-hand bat' : 'Right-hand bat',
              bowlingStyle: p.role === 'BOWLER' ? (idx % 2 === 0 ? 'Right-arm fast' : 'Left-arm orthodox') : 'Right-arm medium',
              nationality: 'Fictional',
              isCaptain: idx === 0,
              isViceCaptain: idx === 2,
              isWicketkeeper: p.role === 'WICKET_KEEPER',
              isSubstitute: false,
              careerStats: { matches: 42 + idx * 3, runs: p.battingRating * 18, wickets: p.bowlingRating > 60 ? p.bowlingRating : 2 },
            })),
          },
          coachingStaff: {
            create: [
              { name: `${teamData.shortName} Head Coach`, role: 'Head Coach', bio: `Fictional tactical lead for ${teamData.name}.` },
              { name: `${teamData.shortName} Batting Coach`, role: 'Batting Coach', bio: `Specializes in T20 powerplay and death-overs batting.` },
              { name: `${teamData.shortName} Bowling Coach`, role: 'Bowling Coach', bio: `Former fictional pace spearhead overseeing bowling plans.` },
              { name: `${teamData.shortName} Fielding Coach`, role: 'Fielding Coach', bio: `Drives boundary-saving agility and catching drills.` },
              { name: `${teamData.shortName} Team Manager`, role: 'Team Manager', bio: `Manages squad logistics and matchday operations.` },
              { name: `${teamData.shortName} Physio`, role: 'Physiotherapist', bio: `Oversees player recovery and injury prevention.` },
            ],
          },
        },
      });
      logger.info({ team: teamData.name }, 'Seeded fictional team');
    } else {
      // Ensure existing players have unique jersey numbers
      for (let idx = 0; idx < existingTeam.players.length; idx++) {
        const p = existingTeam.players[idx]!;
        const targetJersey = JERSEY_NUMBERS[idx] ?? idx + 1;
        if (p.jerseyNumber !== targetJersey) {
          await prisma.player.update({
            where: { id: p.id },
            data: { jerseyNumber: targetJersey },
          });
        }
      }
      if (existingTeam.coachingStaff.length === 0) {
        await prisma.coachingStaff.createMany({
          data: [
            { teamId: existingTeam.id, name: `${teamData.shortName} Head Coach`, role: 'Head Coach', bio: `Fictional tactical lead for ${teamData.name}.` },
            { teamId: existingTeam.id, name: `${teamData.shortName} Batting Coach`, role: 'Batting Coach', bio: `Specializes in T20 powerplay and death-overs batting.` },
            { teamId: existingTeam.id, name: `${teamData.shortName} Bowling Coach`, role: 'Bowling Coach', bio: `Former fictional pace spearhead overseeing bowling plans.` },
            { teamId: existingTeam.id, name: `${teamData.shortName} Fielding Coach`, role: 'Fielding Coach', bio: `Drives boundary-saving agility and catching drills.` },
            { teamId: existingTeam.id, name: `${teamData.shortName} Team Manager`, role: 'Team Manager', bio: `Manages squad logistics and matchday operations.` },
            { teamId: existingTeam.id, name: `${teamData.shortName} Physio`, role: 'Physiotherapist', bio: `Oversees player recovery and injury prevention.` },
          ],
        });
        logger.info({ team: teamData.name }, 'Seeded coaching staff for existing team');
      }
    }
  }

  const allTeams = await prisma.team.findMany();
  const teamByName = new Map(allTeams.map((t) => [t.name, t.id]));

  const demoMatches = [
    {
      id: 'demo',
      title: 'Aurelia Strikers vs Zephyr Titans',
      venue: 'Aurelia National Stadium',
      seriesName: 'KrikBuzz T20 Demo Series',
      team1Id: teamByName.get('Aurelia Strikers') ?? null,
      team2Id: teamByName.get('Zephyr Titans') ?? null,
    },
    {
      id: 'demo-2',
      title: 'Solstice Royals vs Vortex Knights',
      venue: 'Solstice Oval',
      seriesName: 'KrikBuzz T20 Demo Series',
      team1Id: teamByName.get('Solstice Royals') ?? null,
      team2Id: teamByName.get('Vortex Knights') ?? null,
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
      logger.info({ matchId: m.id }, 'Seeded demo match');
    } else if (!existingMatch.team1Id || !existingMatch.team2Id) {
      await prisma.match.update({
        where: { id: m.id },
        data: {
          team1Id: m.team1Id,
          team2Id: m.team2Id,
          venue: m.venue,
          seriesName: m.seriesName,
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
