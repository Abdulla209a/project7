import React, { useState } from 'react';
import { Check, Loader2, CreditCard } from 'lucide-react';
import type { SubscriptionRecord } from '../types';
import { authFetch } from '../lib/firebase';
import { formatDateShort } from '../lib/format';
import { useUzbekScript } from '../lib/uzbek';

interface BillingViewProps {
  subscription: SubscriptionRecord | null;
  activeVendorCount: number;
  onRefresh: () => Promise<void>;
}

const PLAN_TIER_LABELS: Record<'starter' | 'growth' | 'portfolio', string> = {
  starter: "Boshlang'ich",
  growth: "O'sish",
  portfolio: 'Portfel',
};

const PLANS = [
  {
    tier: 'starter' as const,
    name: "Boshlang'ich",
    audience: 'Yangi boshlovchi pudratchilar va kichik obyektlar uchun',
    monthly: 49,
    annual: 39,
    vendorLimit: 25,
    features: [
      '25 tagacha faol subpudratchi',
      'Cheksiz loyiha talab shablonlari',
      'Gemini AI orqali ACORD 25 va shartlar tahlili',
      'Subpudratchilar uchun himoyalangan yuklash havolalari',
    ],
  },
  {
    tier: 'growth' as const,
    name: "O'sish",
    audience: "O'rta hajmdagi qurilish kompaniyalari va mulk guruhlari uchun",
    monthly: 129,
    annual: 103,
    vendorLimit: 125,
    features: [
      '125 tagacha faol subpudratchi',
      'Kamchilik xabarnomasi shablonlari va yuborish tarixi',
      '30 kunlik polis muddati tugashi nazorati',
      'Auditga tayyor CSV hisobot eksporti',
    ],
  },
  {
    tier: 'portfolio' as const,
    name: 'Portfel',
    audience: "Ko'p obyektli bosh pudratchilar va yirik operatorlar uchun",
    monthly: 249,
    annual: 199,
    vendorLimit: 500,
    features: [
      '500 tagacha faol subpudratchi',
      "Ko'p loyihali umbrella va qo'shimcha limitlar nazorati",
      'Tashkilot darajasidagi standart talab sozlamalari',
      "Ko'p yillik sertifikatlarning yagona arxivi",
    ],
  },
];

export const BillingView: React.FC<BillingViewProps> = ({
  subscription,
  activeVendorCount,
  onRefresh,
}) => {
  const { t } = useUzbekScript();
  const [cycle, setCycle] = useState<'monthly' | 'annual'>(
    subscription?.billingCycle === 'annual' ? 'annual' : 'monthly',
  );
  const [processingTier, setProcessingTier] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const currentTier = subscription?.planTier || 'starter';
  const currentLimit = subscription?.vendorLimit || 25;
  const usagePct = Math.min(100, Math.round((activeVendorCount / currentLimit) * 100));
  const currentCycleLabel =
    (subscription?.billingCycle || 'monthly') === 'annual' ? 'yillik' : 'oylik';

  const handleSelectPlan = async (tier: 'starter' | 'growth' | 'portfolio') => {
    setMessage(null);
    setProcessingTier(tier);
    try {
      const res = await authFetch('/api/billing/checkout', {
        method: 'POST',
        body: JSON.stringify({ planTier: tier, billingCycle: cycle }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "To'lov so'rovi bajarilmadi");

      if (data.mode === 'stripe_redirect' && data.checkoutUrl) {
        window.location.assign(data.checkoutUrl);
        return;
      }

      await onRefresh();
      const cycleText = cycle === 'annual' ? 'yillik' : 'oylik';
      setMessage({
        type: 'ok',
        text: `Tarif "${PLAN_TIER_LABELS[tier]}" (${cycleText}) rejasiga yangilandi. Subpudratchilar limiti faollashtirildi.`,
      });
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : "Tarifni almashtirib bo'lmadi",
      });
    } finally {
      setProcessingTier(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-[#DDD7CA] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-[#5C5850]">{t('Faol obuna')}</div>
            <h2 className="mt-1 font-display text-xl font-bold text-[#1C1B18]">
              {t(`${PLAN_TIER_LABELS[currentTier]} tarifi · ${currentCycleLabel}`)}
            </h2>
            <p className="mt-1 text-xs text-[#5C5850]">
              {t('Yangilanish sanasi:')}{' '}
              <span className="font-mono">{formatDateShort(subscription?.currentPeriodEnd)}</span>
              {' · '}
              {t("Stripe to'lov tizimiga tayyor arxitektura")}
            </p>
          </div>

          <div className="w-full max-w-xs">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#5C5850]">{t('Subpudratchilar limiti')}</span>
              <span className="font-mono font-semibold text-[#1C1B18] tabular-nums">
                {activeVendorCount} / {currentLimit}
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#EDE9DF]">
              <div
                className={`h-full transition-all ${
                  usagePct >= 90 ? 'bg-[#B91C1C]' : 'bg-[#1F4E5F]'
                }`}
                style={{ width: `${usagePct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {message && (
        <div
          className={`rounded-md border px-4 py-3 text-sm ${
            message.type === 'ok'
              ? 'border-[#15803D]/30 bg-[#15803D]/8 text-[#15803D]'
              : 'border-[#B91C1C]/30 bg-[#B91C1C]/8 text-[#B91C1C]'
          }`}
        >
          {t(message.text)}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <h3 className="font-display text-lg font-semibold text-[#1C1B18]">
          {t('Mavjud tariflar')}
        </h3>
        <div className="flex items-center gap-1 rounded-md border border-[#DDD7CA] bg-white p-1">
          <button
            type="button"
            onClick={() => setCycle('monthly')}
            className={`rounded px-3 py-1.5 text-xs font-medium cursor-pointer ${
              cycle === 'monthly' ? 'bg-[#1F4E5F] text-white' : 'text-[#5C5850]'
            }`}
          >
            {t('Oylik')}
          </button>
          <button
            type="button"
            onClick={() => setCycle('annual')}
            className={`rounded px-3 py-1.5 text-xs font-medium cursor-pointer ${
              cycle === 'annual' ? 'bg-[#1F4E5F] text-white' : 'text-[#5C5850]'
            }`}
          >
            {t('Yillik (20% chegirma)')}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {PLANS.map((plan) => {
          const isCurrent =
            currentTier === plan.tier && (subscription?.billingCycle || 'monthly') === cycle;
          const price = cycle === 'annual' ? plan.annual : plan.monthly;
          return (
            <div
              key={plan.tier}
              className={`flex flex-col justify-between rounded-lg border bg-white p-6 ${
                isCurrent ? 'border-[#1F4E5F]' : 'border-[#DDD7CA]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h4 className="font-display text-lg font-bold text-[#1C1B18]">
                    {t(plan.name)}
                  </h4>
                  {isCurrent && (
                    <span className="text-xs font-semibold text-[#15803D]">
                      {t('Joriy tarif')}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-[#5C5850]">{t(plan.audience)}</p>
                <div className="mt-4 flex items-baseline gap-1 border-t border-[#DDD7CA] pt-4">
                  <span className="font-mono text-2xl font-bold text-[#1C1B18] tabular-nums">
                    ${price}
                  </span>
                  <span className="text-xs text-[#5C5850]">{t('/ oyiga')}</span>
                </div>
                <div className="mt-1 font-mono text-xs text-[#1F4E5F]">
                  {t(`${plan.vendorLimit} tagacha subpudratchi`)}
                </div>

                <ul className="mt-4 space-y-2 border-t border-[#DDD7CA] pt-4 text-xs text-[#1C1B18]">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#15803D]" />
                      <span>{t(f)}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={isCurrent || processingTier !== null}
                onClick={() => handleSelectPlan(plan.tier)}
                className={`mt-6 inline-flex w-full items-center justify-center gap-2 rounded-md px-4 py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                  isCurrent
                    ? 'border border-[#DDD7CA] bg-[#F6F4EF] text-[#5C5850] cursor-default'
                    : 'bg-[#1F4E5F] text-white hover:bg-[#173B48] disabled:opacity-60'
                }`}
              >
                {processingTier === plan.tier ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CreditCard className="h-3.5 w-3.5" />
                )}
                {isCurrent
                  ? t('Faol obuna')
                  : processingTier === plan.tier
                    ? t('Amalga oshirilmoqda…')
                    : t(`"${plan.name}" tarifiga o'tish`)}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
