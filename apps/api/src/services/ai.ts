import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

export type AiPriority = 'moderation' | 'ask' | 'over_summary' | 'commentary';

class AiService {
  private minuteCount = 0;
  private minuteResetAt = Date.now() + 60_000;
  private dayCount = 0;
  private dayResetAt = Date.now() + 86_400_000;
  private circuitOpenUntil = 0;

  private canCall(priority: AiPriority): boolean {
    if (!env.GEMINI_API_KEY) return false;
    const now = Date.now();
    if (now < this.circuitOpenUntil) return false;

    if (now >= this.minuteResetAt) {
      this.minuteCount = 0;
      this.minuteResetAt = now + 60_000;
    }
    if (now >= this.dayResetAt) {
      this.dayCount = 0;
      this.dayResetAt = now + 86_400_000;
    }

    if (this.dayCount >= env.AI_RPD) return false;

    // Reserve last 20% of RPM for moderation and ask
    const rpmLimit = priority === 'moderation' || priority === 'ask'
      ? env.AI_RPM
      : Math.floor(env.AI_RPM * 0.8);

    return this.minuteCount < rpmLimit;
  }

  async generateText(
    prompt: string,
    priority: AiPriority,
    timeoutMs = 4000,
  ): Promise<string | null> {
    if (!this.canCall(priority)) return null;

    this.minuteCount += 1;
    this.dayCount += 1;

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.GEMINI_MODEL)}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;

    for (let attempt = 0; attempt < 2; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.2, maxOutputTokens: 300 },
          }),
          signal: controller.signal,
        });
        clearTimeout(timer);

        if (res.status === 429) {
          this.circuitOpenUntil = Date.now() + 60_000;
          logger.warn({ priority }, 'Gemini 429 rate limit — opening circuit breaker for 60s');
          return null;
        }
        if (res.status >= 500 && attempt === 0) {
          continue;
        }
        if (!res.ok) {
          return null;
        }

        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? null;
      } catch (err) {
        clearTimeout(timer);
        if (attempt === 1) {
          logger.warn({ err, priority }, 'Gemini call failed');
          return null;
        }
      }
    }
    return null;
  }
}

export const aiService = new AiService();
