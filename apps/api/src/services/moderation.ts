import { aiService } from './ai.js';
import { logger } from '../config/logger.js';

const BLOCKED_TERMS = [
  'fuck',
  'shit',
  'bitch',
  'asshole',
  'bastard',
  'cunt',
  'dick',
  'slut',
  'whore',
  'madarchod',
  'behenchod',
  'bhenchod',
  'chutiya',
  'bhosdike',
  'gaandu',
  'harami',
  'kamina',
  'randi',
  'loda',
  'lauda',
];

export function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/@/g, 'a')
    .replace(/\$/g, 's')
    .replace(/(.)\1{2,}/g, '$1$1')
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function localModerationCheck(message: string): boolean {
  const normalized = normalizeText(message);
  const compact = normalized.replace(/\s+/g, '');
  for (const term of BLOCKED_TERMS) {
    const wordRegex = new RegExp(`\\b${term}\\b`, 'i');
    if (wordRegex.test(normalized) || compact.includes(term)) {
      return false; // abusive
    }
  }
  return true; // clean
}

export async function isChatMessageAllowed(message: string): Promise<boolean> {
  if (!localModerationCheck(message)) {
    return false;
  }

  const prompt = [
    'You are a chat moderator for a live cricket match.',
    'Allow normal cricket banter like "he got murdered for 20" or "that bowler is getting destroyed".',
    'Block only hate speech, slurs, sexual abuse, or severe profanity.',
    'Reply with exactly one word: ALLOW or BLOCK.',
    `Message: ${JSON.stringify(message)}`,
  ].join('\n');

  const result = await aiService.generateText(prompt, 'moderation', 2000);
  if (!result) {
    logger.info('Moderation AI unavailable — using local filter fallback');
    return true;
  }

  return !result.toUpperCase().includes('BLOCK');
}
