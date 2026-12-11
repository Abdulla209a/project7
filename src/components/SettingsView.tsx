import React, { useState } from 'react';
import { Loader2, Save } from 'lucide-react';
import type { OrganizationRecord, UserRecord } from '../types';
import { authFetch } from '../lib/firebase';
import { useUzbekScript } from '../lib/uzbek';

interface SettingsViewProps {
  user: UserRecord;
  organization: OrganizationRecord;
  onRefresh: () => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  organization,
  onRefresh,
}) => {
  const { t } = useUzbekScript();
  const [fullName, setFullName] = useState(user.fullName);
  const [orgName, setOrgName] = useState(organization.name);
  const [industryType, setIndustryType] = useState<'gc' | 'property_manager'>(
    organization.industryType,
  );
  const [defaultGlOccurrence, setDefaultGlOccurrence] = useState(organization.defaultGlOccurrence);
  const [defaultGlAggregate, setDefaultGlAggregate] = useState(organization.defaultGlAggregate);
  const [defaultAutoLimit, setDefaultAutoLimit] = useState(organization.defaultAutoLimit);
  const [defaultWcLimit, setDefaultWcLimit] = useState(organization.defaultWcLimit);
  const [requireAdditionalInsured, setRequireAdditionalInsured] = useState(
    organization.requireAdditionalInsured,
  );
  const [requirePrimaryNonContributory, setRequirePrimaryNonContributory] = useState(
    organization.requirePrimaryNonContributory,
  );
  const [requireWaiverSubrogation, setRequireWaiverSubrogation] = useState(
    organization.requireWaiverSubrogation,
  );

  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setSaving(true);
    try {
      const res = await authFetch('/api/organization', {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: fullName.trim(),
          name: orgName.trim(),
          industryType,
          defaultGlOccurrence: Number(defaultGlOccurrence) || 0,
          defaultGlAggregate: Number(defaultGlAggregate) || 0,
          defaultAutoLimit: Number(defaultAutoLimit) || 0,
          defaultWcLimit: Number(defaultWcLimit) || 0,
          requireAdditionalInsured,
          requirePrimaryNonContributory,
          requireWaiverSubrogation,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Sozlamalarni saqlab bo'lmadi");
      await onRefresh();
      setStatusMsg({ type: 'ok', text: 'Profil va standart polis talablari saqlandi.' });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : "Sozlamalarni saqlashda xatolik",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="max-w-3xl space-y-6">
      {statusMsg && (
        <div
          className={`rounded-md border px-4 py-3 text-sm ${
            statusMsg.type === 'ok'
              ? 'border-[#15803D]/30 bg-[#15803D]/8 text-[#15803D]'
              : 'border-[#B91C1C]/30 bg-[#B91C1C]/8 text-[#B91C1C]'
          }`}
        >
          {t(statusMsg.text)}
        </div>
      )}

      <div className="rounded-lg border border-[#DDD7CA] bg-white p-6 space-y-4">
        <h2 className="font-display text-base font-bold text-[#1C1B18]">
          {t('Hisob va tashkilot profili')}
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-[#5C5850]">
              {t("To'liq ismingiz")}
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#DDD7CA] px-3 py-2 text-sm focus:border-[#1F4E5F] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5C5850]">
              {t('Hisob elektron pochtasi')}
            </label>
            <input
              type="email"
              disabled
              value={user.email}
              className="mt-1 w-full rounded-md border border-[#DDD7CA] bg-[#F6F4EF] px-3 py-2 text-sm text-[#5C5850]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5C5850]">
              {t('Tashkilot nomi')}
            </label>
            <input
              type="text"
              required
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#DDD7CA] px-3 py-2 text-sm focus:border-[#1F4E5F] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5C5850]">
              {t("Asosiy faoliyat yo'nalishi")}
            </label>
            <select
              value={industryType}
              onChange={(e) =>
                setIndustryType(e.target.value === 'property_manager' ? 'property_manager' : 'gc')
              }
              className="mt-1 w-full rounded-md border border-[#DDD7CA] bg-white px-3 py-2 text-sm focus:border-[#1F4E5F] focus:outline-none"
            >
              <option value="gc">{t('Bosh pudratchi / Quruvchi')}</option>
              <option value="property_manager">{t("Tijorat ko'chmas mulk boshqaruvi")}</option>
            </select>
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-[#DDD7CA] bg-white p-6 space-y-4">
        <div>
          <h2 className="font-display text-base font-bold text-[#1C1B18]">
            {t('Loyihalar uchun standart polis mezonlari')}
          </h2>
          <p className="mt-0.5 text-xs text-[#5C5850]">
            {t(
              "Yangi qurilish obyektlari va tijorat binolari yaratilganda ushbu standart talablar avtomatik qo'llaniladi.",
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-[#5C5850]">
              {t("Standart umumiy javobgarlik (har bir hodisa, $)")}
            </label>
            <input
              type="number"
              min={0}
              step={50000}
              value={defaultGlOccurrence}
              onChange={(e) => setDefaultGlOccurrence(Number(e.target.value))}
              className="mt-1 w-full rounded-md border border-[#DDD7CA] font-mono px-3 py-2 text-sm tabular-nums focus:border-[#1F4E5F] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5C5850]">
              {t('Standart umumiy javobgarlik (jami limit, $)')}
            </label>
            <input
              type="number"
              min={0}
              step={50000}
              value={defaultGlAggregate}
              onChange={(e) => setDefaultGlAggregate(Number(e.target.value))}
              className="mt-1 w-full rounded-md border border-[#DDD7CA] font-mono px-3 py-2 text-sm tabular-nums focus:border-[#1F4E5F] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5C5850]">
              {t("Standart avtojavobgarlik limiti ($)")}
            </label>
            <input
              type="number"
              min={0}
              step={50000}
              value={defaultAutoLimit}
              onChange={(e) => setDefaultAutoLimit(Number(e.target.value))}
              className="mt-1 w-full rounded-md border border-[#DDD7CA] font-mono px-3 py-2 text-sm tabular-nums focus:border-[#1F4E5F] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5C5850]">
              {t("Standart ishchilar kompensatsiyasi limiti ($)")}
            </label>
            <input
              type="number"
              min={0}
              step={50000}
              value={defaultWcLimit}
              onChange={(e) => setDefaultWcLimit(Number(e.target.value))}
              className="mt-1 w-full rounded-md border border-[#DDD7CA] font-mono px-3 py-2 text-sm tabular-nums focus:border-[#1F4E5F] focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-2.5 border-t border-[#DDD7CA] pt-4">
          <label className="flex items-center justify-between text-sm cursor-pointer">
            <span>{t("Qo'shimcha sug'urtalanuvchi talabi (CG 20 10 / CG 20 37)")}</span>
            <input
              type="checkbox"
              checked={requireAdditionalInsured}
              onChange={(e) => setRequireAdditionalInsured(e.target.checked)}
              className="h-4 w-4 accent-[#1F4E5F]"
            />
          </label>
          <label className="flex items-center justify-between text-sm cursor-pointer">
            <span>{t('Birlamchi va ulushsiz qoplama talabi')}</span>
            <input
              type="checkbox"
              checked={requirePrimaryNonContributory}
              onChange={(e) => setRequirePrimaryNonContributory(e.target.checked)}
              className="h-4 w-4 accent-[#1F4E5F]"
            />
          </label>
          <label className="flex items-center justify-between text-sm cursor-pointer">
            <span>{t('Subrogatsiyadan voz kechish talabi')}</span>
            <input
              type="checkbox"
              checked={requireWaiverSubrogation}
              onChange={(e) => setRequireWaiverSubrogation(e.target.checked)}
              className="h-4 w-4 accent-[#1F4E5F]"
            />
          </label>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-md bg-[#1F4E5F] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#173B48] disabled:opacity-60 cursor-pointer"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {saving ? t('Saqlanmoqda…') : t('Sozlamalarni saqlash')}
        </button>
      </div>
    </form>
  );
};
