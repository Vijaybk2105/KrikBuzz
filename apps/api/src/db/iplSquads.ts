export interface IplPlayerSeed {
  name: string;
  role: 'BATTER' | 'BOWLER' | 'ALL_ROUNDER' | 'WICKET_KEEPER';
  battingRating: number;
  bowlingRating: number;
  jerseyNumber: number;
  battingStyle: string;
  bowlingStyle: string;
  nationality: string;
  isCaptain?: boolean;
  isViceCaptain?: boolean;
  isWicketkeeper?: boolean;
}

export interface IplStaffSeed {
  name: string;
  role: string;
  bio: string;
}

export interface IplTeamSeed {
  name: string;
  shortName: string;
  color: string;
  homeCity: string;
  season: string;
  players: IplPlayerSeed[];
  coachingStaff: IplStaffSeed[];
}

export const IPL_SEASON = 'IPL 2025';

export const IPL_TEAMS: IplTeamSeed[] = [
  {
    name: 'Royal Challengers Bengaluru',
    shortName: 'RCB',
    color: '#EC1C24',
    homeCity: 'Bengaluru',
    season: IPL_SEASON,
    players: [
      { name: 'Virat Kohli', role: 'BATTER', battingRating: 94, bowlingRating: 18, jerseyNumber: 18, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium', nationality: 'India' },
      { name: 'Phil Salt', role: 'WICKET_KEEPER', battingRating: 86, bowlingRating: 12, jerseyNumber: 61, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium', nationality: 'England', isWicketkeeper: true },
      { name: 'Rajat Patidar', role: 'BATTER', battingRating: 87, bowlingRating: 15, jerseyNumber: 97, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak', nationality: 'India', isCaptain: true },
      { name: 'Devdutt Padikkal', role: 'BATTER', battingRating: 80, bowlingRating: 12, jerseyNumber: 37, battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak', nationality: 'India' },
      { name: 'Liam Livingstone', role: 'ALL_ROUNDER', battingRating: 82, bowlingRating: 70, jerseyNumber: 23, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm legbreak / offbreak', nationality: 'England' },
      { name: 'Jitesh Sharma', role: 'WICKET_KEEPER', battingRating: 79, bowlingRating: 10, jerseyNumber: 99, battingStyle: 'Right-hand bat', bowlingStyle: 'None', nationality: 'India', isWicketkeeper: true },
      { name: 'Tim David', role: 'ALL_ROUNDER', battingRating: 82, bowlingRating: 45, jerseyNumber: 8, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak', nationality: 'Australia' },
      { name: 'Krunal Pandya', role: 'ALL_ROUNDER', battingRating: 74, bowlingRating: 80, jerseyNumber: 24, battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox', nationality: 'India' },
      { name: 'Bhuvneshwar Kumar', role: 'BOWLER', battingRating: 42, bowlingRating: 87, jerseyNumber: 15, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium-fast', nationality: 'India' },
      { name: 'Josh Hazlewood', role: 'BOWLER', battingRating: 25, bowlingRating: 91, jerseyNumber: 38, battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm fast-medium', nationality: 'Australia' },
      { name: 'Yash Dayal', role: 'BOWLER', battingRating: 22, bowlingRating: 83, jerseyNumber: 13, battingStyle: 'Left-hand bat', bowlingStyle: 'Left-arm fast-medium', nationality: 'India' },
    ],
    coachingStaff: [
      { name: 'Andy Flower', role: 'Head Coach', bio: 'Head Coach of Royal Challengers Bengaluru for IPL 2025.' },
      { name: 'Dinesh Karthik', role: 'Batting Coach & Mentor', bio: 'Batting Coach and Mentor for Royal Challengers Bengaluru (IPL 2025).' },
      { name: 'Omkar Salvi', role: 'Bowling Coach', bio: 'Bowling Coach for Royal Challengers Bengaluru (IPL 2025).' },
      { name: 'Richard Halsall', role: 'Fielding Coach', bio: 'Fielding Coach for Royal Challengers Bengaluru (IPL 2025).' },
      { name: 'Mo Bobat', role: 'Director of Cricket', bio: 'Director of Cricket Operations for Royal Challengers Bengaluru (IPL 2025).' },
    ],
  },
  {
    name: 'Chennai Super Kings',
    shortName: 'CSK',
    color: '#FACC15',
    homeCity: 'Chennai',
    season: IPL_SEASON,
    players: [
      { name: 'Ruturaj Gaikwad', role: 'BATTER', battingRating: 90, bowlingRating: 15, jerseyNumber: 31, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak', nationality: 'India', isCaptain: true },
      { name: 'Devon Conway', role: 'BATTER', battingRating: 87, bowlingRating: 10, jerseyNumber: 88, battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm medium', nationality: 'New Zealand' },
      { name: 'Rachin Ravindra', role: 'ALL_ROUNDER', battingRating: 85, bowlingRating: 72, jerseyNumber: 8, battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox', nationality: 'New Zealand' },
      { name: 'Rahul Tripathi', role: 'BATTER', battingRating: 80, bowlingRating: 15, jerseyNumber: 52, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium', nationality: 'India' },
      { name: 'Shivam Dube', role: 'ALL_ROUNDER', battingRating: 86, bowlingRating: 66, jerseyNumber: 25, battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm medium', nationality: 'India' },
      { name: 'Ravindra Jadeja', role: 'ALL_ROUNDER', battingRating: 80, bowlingRating: 86, jerseyNumber: 9, battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox', nationality: 'India', isViceCaptain: true },
      { name: 'MS Dhoni', role: 'WICKET_KEEPER', battingRating: 82, bowlingRating: 10, jerseyNumber: 7, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium', nationality: 'India', isWicketkeeper: true },
      { name: 'Ravichandran Ashwin', role: 'ALL_ROUNDER', battingRating: 62, bowlingRating: 85, jerseyNumber: 99, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak', nationality: 'India' },
      { name: 'Noor Ahmad', role: 'BOWLER', battingRating: 24, bowlingRating: 87, jerseyNumber: 15, battingStyle: 'Right-hand bat', bowlingStyle: 'Left-arm wrist-spin', nationality: 'Afghanistan' },
      { name: 'Khaleel Ahmed', role: 'BOWLER', battingRating: 22, bowlingRating: 84, jerseyNumber: 71, battingStyle: 'Right-hand bat', bowlingStyle: 'Left-arm fast-medium', nationality: 'India' },
      { name: 'Matheesha Pathirana', role: 'BOWLER', battingRating: 18, bowlingRating: 90, jerseyNumber: 81, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast', nationality: 'Sri Lanka' },
    ],
    coachingStaff: [
      { name: 'Stephen Fleming', role: 'Head Coach', bio: 'Head Coach of Chennai Super Kings for IPL 2025.' },
      { name: 'Sridharan Sriram', role: 'Assistant Bowling Coach', bio: 'Assistant Bowling Coach for Chennai Super Kings (IPL 2025).' },
    ],
  },
  {
    name: 'Mumbai Indians',
    shortName: 'MI',
    color: '#004BA0',
    homeCity: 'Mumbai',
    season: IPL_SEASON,
    players: [
      { name: 'Rohit Sharma', role: 'BATTER', battingRating: 91, bowlingRating: 15, jerseyNumber: 45, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak', nationality: 'India' },
      { name: 'Ryan Rickelton', role: 'WICKET_KEEPER', battingRating: 82, bowlingRating: 10, jerseyNumber: 44, battingStyle: 'Left-hand bat', bowlingStyle: 'None', nationality: 'South Africa', isWicketkeeper: true },
      { name: 'Will Jacks', role: 'ALL_ROUNDER', battingRating: 83, bowlingRating: 68, jerseyNumber: 22, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak', nationality: 'England' },
      { name: 'Suryakumar Yadav', role: 'BATTER', battingRating: 93, bowlingRating: 12, jerseyNumber: 63, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium', nationality: 'India', isViceCaptain: true },
      { name: 'Tilak Varma', role: 'BATTER', battingRating: 87, bowlingRating: 35, jerseyNumber: 9, battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak', nationality: 'India' },
      { name: 'Hardik Pandya', role: 'ALL_ROUNDER', battingRating: 86, bowlingRating: 82, jerseyNumber: 33, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium-fast', nationality: 'India', isCaptain: true },
      { name: 'Naman Dhir', role: 'ALL_ROUNDER', battingRating: 78, bowlingRating: 58, jerseyNumber: 19, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm offbreak', nationality: 'India' },
      { name: 'Mitchell Santner', role: 'ALL_ROUNDER', battingRating: 66, bowlingRating: 84, jerseyNumber: 74, battingStyle: 'Left-hand bat', bowlingStyle: 'Slow left-arm orthodox', nationality: 'New Zealand' },
      { name: 'Deepak Chahar', role: 'BOWLER', battingRating: 44, bowlingRating: 85, jerseyNumber: 90, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium-fast', nationality: 'India' },
      { name: 'Trent Boult', role: 'BOWLER', battingRating: 28, bowlingRating: 89, jerseyNumber: 18, battingStyle: 'Right-hand bat', bowlingStyle: 'Left-arm fast-medium', nationality: 'New Zealand' },
      { name: 'Jasprit Bumrah', role: 'BOWLER', battingRating: 22, bowlingRating: 96, jerseyNumber: 93, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast', nationality: 'India' },
    ],
    coachingStaff: [
      { name: 'Mahela Jayawardene', role: 'Head Coach', bio: 'Head Coach of Mumbai Indians for IPL 2025.' },
      { name: 'Kieron Pollard', role: 'Batting Coach', bio: 'Batting Coach for Mumbai Indians (IPL 2025).' },
      { name: 'Lasith Malinga', role: 'Bowling Coach', bio: 'Bowling Coach for Mumbai Indians (IPL 2025).' },
      { name: 'Paras Mhambrey', role: 'Bowling Coach', bio: 'Fast bowling coach working alongside Malinga for Mumbai Indians (IPL 2025).' },
    ],
  },
  {
    name: 'Kolkata Knight Riders',
    shortName: 'KKR',
    color: '#6D28D9',
    homeCity: 'Kolkata',
    season: IPL_SEASON,
    players: [
      { name: 'Quinton de Kock', role: 'WICKET_KEEPER', battingRating: 86, bowlingRating: 10, jerseyNumber: 16, battingStyle: 'Left-hand bat', bowlingStyle: 'None', nationality: 'South Africa', isWicketkeeper: true },
      { name: 'Sunil Narine', role: 'ALL_ROUNDER', battingRating: 82, bowlingRating: 88, jerseyNumber: 74, battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak', nationality: 'West Indies' },
      { name: 'Ajinkya Rahane', role: 'BATTER', battingRating: 83, bowlingRating: 12, jerseyNumber: 3, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium', nationality: 'India', isCaptain: true },
      { name: 'Angkrish Raghuvanshi', role: 'BATTER', battingRating: 78, bowlingRating: 20, jerseyNumber: 18, battingStyle: 'Right-hand bat', bowlingStyle: 'Slow left-arm orthodox', nationality: 'India' },
      { name: 'Venkatesh Iyer', role: 'ALL_ROUNDER', battingRating: 84, bowlingRating: 60, jerseyNumber: 25, battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm medium', nationality: 'India', isViceCaptain: true },
      { name: 'Rinku Singh', role: 'BATTER', battingRating: 86, bowlingRating: 15, jerseyNumber: 35, battingStyle: 'Left-hand bat', bowlingStyle: 'Right-arm offbreak', nationality: 'India' },
      { name: 'Andre Russell', role: 'ALL_ROUNDER', battingRating: 87, bowlingRating: 80, jerseyNumber: 12, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast-medium', nationality: 'West Indies' },
      { name: 'Ramandeep Singh', role: 'ALL_ROUNDER', battingRating: 76, bowlingRating: 68, jerseyNumber: 22, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm medium', nationality: 'India' },
      { name: 'Harshit Rana', role: 'BOWLER', battingRating: 32, bowlingRating: 85, jerseyNumber: 23, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast', nationality: 'India' },
      { name: 'Varun Chakravarthy', role: 'BOWLER', battingRating: 20, bowlingRating: 90, jerseyNumber: 29, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm legbreak', nationality: 'India' },
      { name: 'Anrich Nortje', role: 'BOWLER', battingRating: 18, bowlingRating: 87, jerseyNumber: 20, battingStyle: 'Right-hand bat', bowlingStyle: 'Right-arm fast', nationality: 'South Africa' },
    ],
    coachingStaff: [
      { name: 'Chandrakant Pandit', role: 'Head Coach', bio: 'Head Coach of Kolkata Knight Riders for IPL 2025.' },
      { name: 'Dwayne Bravo', role: 'Mentor', bio: 'Team Mentor for Kolkata Knight Riders (IPL 2025).' },
      { name: 'Bharat Arun', role: 'Bowling Coach', bio: 'Bowling Coach for Kolkata Knight Riders (IPL 2025).' },
      { name: 'Carl Crowe', role: 'Spin Bowling Coach', bio: 'Spin Bowling Coach for Kolkata Knight Riders (IPL 2025).' },
    ],
  },
];
