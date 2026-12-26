import { z } from 'zod';

export const RoleSchema = z.enum(['FAN', 'ADMIN']);
export type Role = z.infer<typeof RoleSchema>;

export const ErrorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
  }),
});
export type ErrorResponse = z.infer<typeof ErrorResponseSchema>;

export const SignupSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
  email: z.string().trim().email('Valid email is required').max(255),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .refine((val) => Buffer.byteLength(val, 'utf8') <= 72, {
      message: 'Password must be at most 72 bytes',
    }),
});
export type SignupInput = z.infer<typeof SignupSchema>;

export const LoginSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
});
export type LoginInput = z.infer<typeof LoginSchema>;

export const UserPublicSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  email: z.string().email(),
  role: RoleSchema,
});
export type UserPublic = z.infer<typeof UserPublicSchema>;

export const AuthResponseSchema = z.object({
  token: z.string(),
  user: UserPublicSchema,
});
export type AuthResponse = z.infer<typeof AuthResponseSchema>;

export const ExtraTypeSchema = z.enum(['WD', 'NB', 'B', 'LB']);
export type ExtraType = z.infer<typeof ExtraTypeSchema>;

export const DismissalTypeSchema = z.enum([
  'BOWLED',
  'CAUGHT',
  'CAUGHT_AND_BOWLED',
  'LBW',
  'RUN_OUT',
  'STUMPED',
  'HIT_WICKET',
  'RETIRED_OUT',
]);
export type DismissalType = z.infer<typeof DismissalTypeSchema>;

export const PlayerRefSchema = z.object({
  id: z.string(),
  name: z.string(),
});
export type PlayerRef = z.infer<typeof PlayerRefSchema>;

export const WicketInfoSchema = z.object({
  type: DismissalTypeSchema,
  playerOut: PlayerRefSchema,
  fielder: PlayerRefSchema.nullable(),
  assistFielder: PlayerRefSchema.nullable().optional(),
  isBowlerWicket: z.boolean().optional(),
  description: z.string().optional(),
});
export type WicketInfo = z.infer<typeof WicketInfoSchema>;

export const BallSchema = z.object({
  seq: z.number().int().positive(),
  matchId: z.string(),
  cycle: z.number().int().positive(),
  innings: z.number().int().min(1).max(2),
  over: z.number().int().min(0),
  ball: z.number().int().min(0).max(6),
  displayLabel: z.string().optional(),
  striker: PlayerRefSchema,
  nonStriker: PlayerRefSchema,
  bowler: PlayerRefSchema,
  batterRuns: z.number().int().min(0),
  extraRuns: z.number().int().min(0),
  extraType: ExtraTypeSchema.nullable(),
  totalRuns: z.number().int().min(0),
  isLegal: z.boolean(),
  isFreeHit: z.boolean(),
  wicket: WicketInfoSchema.nullable(),
  commentary: z.string(),
  score: z.object({
    runs: z.number().int().min(0),
    wickets: z.number().int().min(0).max(10),
    overs: z.string(),
    target: z.number().int().positive().nullable(),
  }),
  timestamp: z.string(),
});
export type Ball = z.infer<typeof BallSchema>;

export const PredictionBucketSchema = z.enum(['0-3', '4-6', '7-9', '10-12', '13+']);
export type PredictionBucket = z.infer<typeof PredictionBucketSchema>;

export const CreatePredictionSchema = z.object({
  bucket: PredictionBucketSchema,
});

export const ChatMessageInputSchema = z.object({
  message: z.string().trim().min(1).max(280),
});

export const AskInputSchema = z.object({
  question: z.string().trim().min(1).max(300),
});

export const SimulateActionSchema = z.object({
  action: z.enum(['start', 'stop', 'reset']),
});

export * from './scoring.js';
export * from './prng.js';
export * from './predictions.js';
export * from './analytics.js';
export * from './dls.js';
export * from './subscriptions.js';
