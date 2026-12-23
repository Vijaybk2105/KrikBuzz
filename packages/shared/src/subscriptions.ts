export type PlanCode = 'FREE' | 'PRO_MONTHLY' | 'PRO_ANNUAL';

export type EntitlementKey =
  | 'live_scores'
  | 'basic_commentary'
  | 'scorecards'
  | 'ask_expanded'
  | 'ai_match_analysis'
  | 'advanced_comparison'
  | 'custom_alerts'
  | 'downloadable_reports'
  | 'ad_free';

export interface SubscriptionPlanDef {
  code: PlanCode;
  name: string;
  priceInr: number;
  pricePaise: number;
  interval: 'month' | 'year' | null;
  experimental: true;
  askDailyLimit: number;
  entitlements: readonly EntitlementKey[];
  highlights: readonly string[];
}

export const SUBSCRIPTION_PLANS: readonly SubscriptionPlanDef[] = [
  {
    code: 'FREE',
    name: 'Free',
    priceInr: 0,
    pricePaise: 0,
    interval: null,
    experimental: true,
    askDailyLimit: 10,
    entitlements: ['live_scores', 'basic_commentary', 'scorecards'],
    highlights: [
      'Live scores & ball-by-ball updates',
      'Basic commentary & scorecards',
      'Match results & basic statistics',
      'Limited Ask the Match (10/day)',
      'Community chat & predictions',
    ],
  },
  {
    code: 'PRO_MONTHLY',
    name: 'Pro Monthly',
    priceInr: 99,
    pricePaise: 9900,
    interval: 'month',
    experimental: true,
    askDailyLimit: 100,
    entitlements: [
      'live_scores',
      'basic_commentary',
      'scorecards',
      'ask_expanded',
      'ai_match_analysis',
      'advanced_comparison',
      'custom_alerts',
      'downloadable_reports',
      'ad_free',
    ],
    highlights: [
      'Expanded Ask the Match (100/day)',
      'Advanced AI match analysis & insights',
      'Advanced player comparisons & form trends',
      'Custom match & milestone alerts',
      'Downloadable match reports & ad-free view',
    ],
  },
  {
    code: 'PRO_ANNUAL',
    name: 'Pro Annual',
    priceInr: 799,
    pricePaise: 79900,
    interval: 'year',
    experimental: true,
    askDailyLimit: 100,
    entitlements: [
      'live_scores',
      'basic_commentary',
      'scorecards',
      'ask_expanded',
      'ai_match_analysis',
      'advanced_comparison',
      'custom_alerts',
      'downloadable_reports',
      'ad_free',
    ],
    highlights: [
      'Everything in Pro Monthly',
      'Save 33% with annual billing (experimental)',
      'Expanded Ask the Match (100/day)',
      'Downloadable match reports & ad-free view',
    ],
  },
] as const;

export function getPlanByCode(code: string): SubscriptionPlanDef {
  return SUBSCRIPTION_PLANS.find((p) => p.code === code) ?? SUBSCRIPTION_PLANS[0]!;
}
