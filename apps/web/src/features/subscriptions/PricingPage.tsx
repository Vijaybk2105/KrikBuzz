import { useQuery } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { SubscriptionPlanDef } from '@krikbuzz/shared';
import { apiFetch } from '../../lib/api';

interface PlansResponse {
  plans: SubscriptionPlanDef[];
  livePaymentsEnabled: boolean;
  note: string;
}

interface MySubscriptionResponse {
  subscription: {
    planCode: string;
    status: string;
    currentPeriodEnd: string | null;
    askDailyLimit: number;
  };
}

export function PricingPage({ isLoggedIn }: { isLoggedIn: boolean }) {
  const { data, isLoading } = useQuery({
    queryKey: ['subscription-plans'],
    queryFn: () => apiFetch<PlansResponse>('/api/subscriptions/plans'),
  });

  const { data: mySub } = useQuery({
    queryKey: ['subscription-me'],
    queryFn: () => apiFetch<MySubscriptionResponse>('/api/subscriptions/me'),
    enabled: isLoggedIn,
  });

  if (isLoading) {
    return <div className="max-w-5xl mx-auto p-4 text-sm text-[var(--muted)]">Loading plans...</div>;
  }

  return (
    <div className="max-w-5xl mx-auto p-4 space-y-6">
      <div className="border-b border-[var(--border)] pb-3 space-y-1">
        <h1 className="font-score text-3xl font-bold tracking-tight">PLANS &amp; SUBSCRIPTIONS</h1>
        <p className="text-xs text-[var(--muted)]">{data?.note}</p>
        {mySub && (
          <p className="text-xs text-[var(--emerald)] font-semibold pt-1">
            Current plan: {mySub.subscription.planCode} ({mySub.subscription.status}) • Ask limit:{' '}
            {mySub.subscription.askDailyLimit}/day
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {(data?.plans ?? []).map((plan) => {
          const isCurrent = mySub?.subscription.planCode === plan.code;
          const isPro = plan.code !== 'FREE';
          return (
            <div
              key={plan.code}
              className={`border rounded-[4px] bg-[var(--surface)] p-5 flex flex-col justify-between space-y-4 ${
                isPro ? 'border-[var(--emerald)]' : 'border-[var(--border)]'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-score text-2xl font-bold">{plan.name}</h2>
                  {isCurrent && (
                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 bg-[var(--emerald)] text-black rounded-[3px]">
                      Active
                    </span>
                  )}
                </div>
                <div className="font-score text-3xl font-bold">
                  ₹{plan.priceInr}
                  {plan.interval && (
                    <span className="text-sm font-sans font-normal text-[var(--muted)]">
                      /{plan.interval}
                    </span>
                  )}
                </div>
                <ul className="space-y-1.5 text-xs">
                  {plan.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2">
                      <Check size={14} className="text-[var(--emerald)] shrink-0 mt-0.5" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {isLoggedIn ? (
                <button
                  disabled
                  className="w-full py-2 text-xs font-semibold border border-[var(--border)] rounded-[4px] text-[var(--muted)] cursor-not-allowed"
                >
                  {isCurrent ? 'Current Plan' : 'Live payments not enabled yet'}
                </button>
              ) : (
                <Link
                  to="/signup"
                  className="block text-center w-full py-2 text-xs font-semibold bg-[var(--emerald)] text-black rounded-[4px]"
                >
                  Sign Up Free
                </Link>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
