import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { AdminOverviewPayload, ComplianceStatus } from '../types';
import { authFetch } from '../lib/firebase';
import { formatCurrency, formatDateShort, STATUS_META } from '../lib/format';
import { useUzbekScript } from '../lib/uzbek';

const TIER_LABELS: Record<string, string> = {
  starter: "Boshlang'ich",
  growth: "O'sish",
  portfolio: 'Portfel',
};

export const AdminView: React.FC = () => {
  const { t } = useUzbekScript();
  const [data, setData] = useState<AdminOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAdmin = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/admin/overview');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Admin ma'lumotlarini yuklab bo'lmadi");
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin panel yuklashda xatolik');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdmin();
  }, []);

  if (loading) {
    return (
      <div className="rounded-lg border border-[#DDD7CA] bg-white p-8 text-sm text-[#5C5850]">
        {t("Platforma ko'rsatkichlari bazadan yuklanmoqda…")}
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-lg border border-[#B91C1C]/30 bg-white p-6 text-sm text-[#B91C1C]">
        {t(error || "Admin ma'lumotlari mavjud emas")}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-lg font-bold text-[#1C1B18]">
            {t('Platforma umumiy holati')}
          </h2>
          <p className="text-xs text-[#5C5850]">
            {t("Barcha tashkilotlar bo'yicha jonli statistika va tarif taqsimoti")}
          </p>
        </div>
        <button
          type="button"
          onClick={loadAdmin}
          className="inline-flex items-center gap-2 rounded-md border border-[#DDD7CA] bg-white px-3 py-1.5 text-xs font-medium text-[#1C1B18] hover:bg-[#EDE9DF] cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          {t('Yangilash')}
        </button>
      </div>

      <div className="grid grid-cols-1 divide-y divide-[#DDD7CA] rounded-lg border border-[#DDD7CA] bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-5">
        <div className="p-5">
          <div className="text-xs text-[#5C5850]">{t('Tashkilotlar')}</div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#1C1B18] tabular-nums">
            {data.totals.organizations}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-[#5C5850]">{t("Ro'yxatdan o'tgan foydalanuvchilar")}</div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#1C1B18] tabular-nums">
            {data.totals.users}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-[#5C5850]">{t('Kuzatilayotgan subpudratchilar')}</div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#1C1B18] tabular-nums">
            {data.totals.vendors}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-[#5C5850]">{t('Tekshirilgan COI lar')}</div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#1C1B18] tabular-nums">
            {data.totals.certificatesAudited}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-[#5C5850]">{t('Taxminiy MRR')}</div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#15803D] tabular-nums">
            {formatCurrency(data.totals.estimatedMrr)}
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-[#DDD7CA] bg-white p-6">
        <h3 className="font-display text-sm font-semibold text-[#1C1B18]">
          {t("Biriktirmalar holati bo'yicha taqsimot")}
        </h3>
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-5">
          {data.statusBreakdown.map((item) => {
            const label =
              STATUS_META[item.status as ComplianceStatus]?.label ?? item.status.replace('_', ' ');
            return (
              <div key={item.status} className="rounded-md border border-[#DDD7CA] bg-[#F6F4EF] p-3">
                <div className="text-xs text-[#5C5850]">{t(label)}</div>
                <div className="mt-1 font-mono text-xl font-semibold text-[#1C1B18] tabular-nums">
                  {item.count}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-[#DDD7CA] bg-white">
        <div className="border-b border-[#DDD7CA] px-6 py-4">
          <h3 className="font-display text-sm font-semibold text-[#1C1B18]">
            {t('Tashkilot ishchi maydonlari')}
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#DDD7CA] bg-[#F6F4EF] text-[#5C5850]">
              <tr>
                <th className="px-4 py-3 font-medium">{t('Tashkilot')}</th>
                <th className="px-4 py-3 font-medium">{t('Egasi')}</th>
                <th className="px-4 py-3 font-medium">{t('Soha')}</th>
                <th className="px-4 py-3 font-medium">{t('Tarif')}</th>
                <th className="px-4 py-3 font-medium text-right">{t('Pudratchi limiti')}</th>
                <th className="px-4 py-3 font-medium text-right">{t('Yaratilgan sana')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDD7CA]">
              {data.organizations.map((org) => {
                const tier = org.planTier || 'starter';
                const cycleText = org.billingCycle === 'annual' ? 'yillik' : 'oylik';
                const sectorLabel =
                  org.industryType === 'property_manager' ? 'Mulk boshqaruvi' : 'Bosh pudratchi';
                return (
                  <tr key={org.id} className="hover:bg-[#F6F4EF]/60">
                    <td className="px-4 py-3 font-medium text-[#1C1B18]">{org.name}</td>
                    <td className="px-4 py-3 text-[#5C5850]">{org.ownerEmail}</td>
                    <td className="px-4 py-3 text-[#5C5850]">{t(sectorLabel)}</td>
                    <td className="px-4 py-3 text-[#1F4E5F] font-medium">
                      {t(`${TIER_LABELS[tier] ?? tier} (${cycleText})`)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {org.vendorLimit ?? 25}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-[#5C5850] tabular-nums">
                      {formatDateShort(org.createdAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
