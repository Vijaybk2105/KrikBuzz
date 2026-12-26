import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

export type AiPriority = 'moderation' | 'ask' | 'over_summary' | 'commentary';

export interface AiFeatureToggles {
  commentary: boolean;
  overSummary: boolean;
  ask: boolean;
  moderation: boolean;
}

export interface AiConfigUpdate {
  enabled?: boolean;
  rpmLimit?: number;
  rpdLimit?: number;
  features?: Partial<AiFeatureToggles>;
}

class AiService {
  private minuteCount = 0;
  private minuteResetAt = Date.now() + 60_000;
  private dayCount = 0;
  private dayResetAt = Date.now() + 86_400_000;
  private circuitOpenUntil = 0;
  private totalRequests = 0;
  private totalFailures = 0;
  private lastErrorAt: string | null = null;
  private lastErrorCode: string | null = null;
  private enabled = true;
  private rpmOverride: number | null = null;
  private rpdOverride: number | null = null;
  private features: AiFeatureToggles = {
    commentary: true,
    overSummary: true,
    ask: true,
    moderation: true,
  };

  private get effectiveRpm(): number {
    return this.rpmOverride ?? env.AI_RPM;
  }

  private get effectiveRpd(): number {
    return this.rpdOverride ?? env.AI_RPD;
  }

  private isFeatureEnabled(priority: AiPriority): boolean {
    if (!this.enabled) return false;
    if (priority === 'over_summary') return this.features.overSummary;
    return this.features[priority];
  }

  getStats() {
    const now = Date.now();
    return {
      configured: Boolean(env.GEMINI_API_KEY),
      model: env.GEMINI_MODEL,
      enabled: this.enabled,
      circuitOpen: now < this.circuitOpenUntil,
      circuitOpenUntil: now < this.circuitOpenUntil ? new Date(this.circuitOpenUntil).toISOString() : null,
      rpmLimit: this.effectiveRpm,
      rpdLimit: this.effectiveRpd,
      minuteCount: now >= this.minuteResetAt ? 0 : this.minuteCount,
      dayCount: now >= this.dayResetAt ? 0 : this.dayCount,
      totalRequests: this.totalRequests,
      totalFailures: this.totalFailures,
      lastErrorAt: this.lastErrorAt,
      lastErrorCode: this.lastErrorCode,
      features: { ...this.features },
    };
  }

  updateConfig(update: AiConfigUpdate) {
    if (typeof update.enabled === 'boolean') this.enabled = update.enabled;
    if (typeof update.rpmLimit === 'number' && Number.isFinite(update.rpmLimit) && update.rpmLimit >= 0) {
      this.rpmOverride = Math.min(Math.floor(update.rpmLimit), 1000);
    }
    if (typeof update.rpdLimit === 'number' && Number.isFinite(update.rpdLimit) && update.rpdLimit >= 0) {
      this.rpdOverride = Math.min(Math.floor(update.rpdLimit), 100_000);
    }
    if (update.features) {
      if (typeof update.features.commentary === 'boolean') this.features.commentary = update.features.commentary;
      if (typeof update.features.overSummary === 'boolean') this.features.overSummary = update.features.overSummary;
      if (typeof update.features.ask === 'boolean') this.features.ask = update.features.ask;
      if (typeof update.features.moderation === 'boolean') this.features.moderation = update.features.moderation;
    }
    return this.getStats();
  }

  private canCall(priority: AiPriority): boolean {
    if (!env.GEMINI_API_KEY) return false;
    if (!this.isFeatureEnabled(priority)) return false;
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

    if (this.dayCount >= this.effectiveRpd) return false;

    // Reserve last 20% of RPM for moderation and ask
    const rpmLimit = priority === 'moderation' || priority === 'ask'
      ? this.effectiveRpm
      : Math.floor(this.effectiveRpm * 0.8);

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
    this.totalRequests += 1;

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
          this.totalFailures += 1;
          this.lastErrorAt = new Date().toISOString();
          this.lastErrorCode = 'HTTP_429';
          logger.warn({ priority }, 'Gemini 429 rate limit — opening circuit breaker for 60s');
          return null;
        }
        if (res.status >= 500 && attempt === 0) {
          continue;
        }
        if (!res.ok) {
          this.totalFailures += 1;
          this.lastErrorAt = new Date().toISOString();
          this.lastErrorCode = `HTTP_${res.status}`;
          return null;
        }

        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? null;
      } catch (err) {
        clearTimeout(timer);
        if (attempt === 1) {
          this.totalFailures += 1;
          this.lastErrorAt = new Date().toISOString();
          this.lastErrorCode = (err as Error).name || 'NETWORK_ERROR';
          logger.warn({ err, priority }, 'Gemini call failed');
          return null;
        }
      }
    }
    return null;
  }
}

export const aiService = new AiService();
