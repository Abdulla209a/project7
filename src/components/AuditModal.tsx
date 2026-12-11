import React, { useState } from 'react';
import { Upload, FileText, SlidersHorizontal, X, Loader2 } from 'lucide-react';
import { SAMPLE_ACORD_TEXT } from '../lib/format';
import { useUzbekScript } from '../lib/uzbek';

interface AuditModalProps {
  title: string;
  subtitle: string;
  onClose: () => void;
  onSubmitAudit: (payload: Record<string, unknown>) => Promise<void>;
}

export const AuditModal: React.FC<AuditModalProps> = ({
  title,
  subtitle,
  onClose,
  onSubmitAudit,
}) => {
  const { t } = useUzbekScript();
  const [tab, setTab] = useState<'file' | 'text' | 'manual'>('text');
  const [certificateText, setCertificateText] = useState('');
  const [fileInfo, setFileInfo] = useState<{
    name: string;
    mimeType: string;
    base64: string;
  } | null>(null);

  const [insurerName, setInsurerName] = useState('Travelers Indemnity Co.');
  const [policyNumber, setPolicyNumber] = useState('TRV-2026-8841');
  const [effectiveDate, setEffectiveDate] = useState('2026-01-01');
  const [expirationDate, setExpirationDate] = useState('2027-01-01');
  const [glEachOccurrence, setGlEachOccurrence] = useState(1000000);
  const [glAggregate, setGlAggregate] = useState(2000000);
  const [autoLimit, setAutoLimit] = useState(1000000);
  const [wcLimit, setWcLimit] = useState(1000000);
  const [umbrellaLimit, setUmbrellaLimit] = useState(2000000);
  const [hasAdditionalInsured, setHasAdditionalInsured] = useState(true);
  const [hasPrimaryNonContributory, setHasPrimaryNonContributory] = useState(true);
  const [hasWaiverSubrogation, setHasWaiverSubrogation] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setError(t("Fayl hajmi 8 MB dan oshmasligi kerak."));
      return;
    }
    const allowed = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setError(t("Qo'llab-quvvatlanadigan formatlar: PDF, PNG, JPG yoki WEBP."));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      setFileInfo({ name: file.name, mimeType: file.type, base64 });
    };
    reader.onerror = () => {
      setError(t("Tanlangan faylni o'qib bo'lmadi."));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (tab === 'file' && !fileInfo) {
      setError(t("Avval PDF yoki rasm sertifikat faylini tanlang."));
      return;
    }
    if (tab === 'text' && certificateText.trim().length < 20) {
      setError(t("Kamida 20 ta belgi sertifikat matnini kiriting yoki namuna ACORD 25 ni yuklang."));
      return;
    }

    setSubmitting(true);
    try {
      if (tab === 'file' && fileInfo) {
        await onSubmitAudit({
          mode: 'ai_document',
          fileBase64: fileInfo.base64,
          mimeType: fileInfo.mimeType,
          fileName: fileInfo.name,
        });
      } else if (tab === 'text') {
        await onSubmitAudit({
          mode: 'ai_document',
          certificateText: certificateText.trim(),
          fileName: 'ACORD25_Text_Submission.txt',
        });
      } else {
        await onSubmitAudit({
          mode: 'manual',
          fileName: `Manual_${policyNumber}`,
          manualData: {
            insurerName,
            policyNumber,
            effectiveDate,
            expirationDate,
            glEachOccurrence: Number(glEachOccurrence) || 0,
            glAggregate: Number(glAggregate) || 0,
            autoLimit: Number(autoLimit) || 0,
            wcLimit: Number(wcLimit) || 0,
            umbrellaLimit: Number(umbrellaLimit) || 0,
            hasAdditionalInsured,
            hasPrimaryNonContributory,
            hasWaiverSubrogation,
          },
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("COI auditida xatolik"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1B18]/45 p-4">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-[#DDD7CA] bg-white shadow-xl">
        <div className="flex items-start justify-between border-b border-[#DDD7CA] px-6 py-4">
          <div>
            <h3 className="font-display text-lg font-bold text-[#1C1B18]">{t(title)}</h3>
            <p className="mt-0.5 text-xs text-[#5C5850]">{t(subtitle)}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Audit oynasini yopish")}
            className="rounded-md p-1.5 text-[#5C5850] hover:bg-[#F6F4EF] hover:text-[#1C1B18] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6">
          <div className="flex flex-wrap gap-1 rounded-md border border-[#DDD7CA] bg-[#F6F4EF] p-1">
            <button
              type="button"
              onClick={() => setTab('text')}
              className={`inline-flex flex-1 items-center justify-center gap-2 rounded px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'text' ? 'bg-white text-[#1C1B18] shadow-xs' : 'text-[#5C5850] hover:text-[#1C1B18]'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              {t("ACORD matnini joylash (AI)")}
            </button>
            <button
              type="button"
              onClick={() => setTab('file')}
              className={`inline-flex flex-1 items-center justify-center gap-2 rounded px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'file' ? 'bg-white text-[#1C1B18] shadow-xs' : 'text-[#5C5850] hover:text-[#1C1B18]'
              }`}
            >
              <Upload className="h-3.5 w-3.5" />
              {t("PDF / Rasm yuklash (AI)")}
            </button>
            <button
              type="button"
              onClick={() => setTab('manual')}
              className={`inline-flex flex-1 items-center justify-center gap-2 rounded px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'manual' ? 'bg-white text-[#1C1B18] shadow-xs' : 'text-[#5C5850] hover:text-[#1C1B18]'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              {t("Qo'lda kiritish")}
            </button>
          </div>

          {error && (
            <div className="mt-4 rounded-md border border-[#B91C1C]/30 bg-[#B91C1C]/8 px-3.5 py-2.5 text-xs text-[#B91C1C]">
              {t(error)}
            </div>
          )}

          {tab === 'text' && (
            <div className="mt-5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-[#1C1B18]">
                  {t("ACORD 25 / Qo'shimcha shartlar matni")}
                </label>
                <button
                  type="button"
                  onClick={() => setCertificateText(SAMPLE_ACORD_TEXT)}
                  className="text-xs font-medium text-[#1F4E5F] hover:underline cursor-pointer"
                >
                  {t("Namuna ACORD 25 matnini yuklash")}
                </button>
              </div>
              <textarea
                rows={10}
                value={certificateText}
                onChange={(e) => setCertificateText(e.target.value)}
                placeholder={t("Subpudratchi sug'urta sertifikati matnini shu yerga joylang...")}
                className="mt-2 w-full rounded-md border border-[#DDD7CA] bg-[#F6F4EF]/50 p-3 font-mono text-xs text-[#1C1B18] focus:border-[#1F4E5F] focus:outline-none"
              />
            </div>
          )}

          {tab === 'file' && (
            <div className="mt-5">
              <label className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#1F4E5F]/40 bg-[#F6F4EF]/60 px-6 py-10 text-center cursor-pointer hover:bg-[#EDE9DF]/60">
                <Upload className="h-7 w-7 text-[#1F4E5F]" />
                <span className="mt-3 text-sm font-medium text-[#1C1B18]">
                  {fileInfo ? fileInfo.name : t("COI PDF yoki rasm tanlang (PNG, JPG, WEBP)")}
                </span>
                <span className="mt-1 text-xs text-[#5C5850]">
                  {t("Maksimal hajm 8 MB · Gemini orqali serverda tekshiriladi")}
                </span>
                <input
                  type="file"
                  accept="application/pdf,image/png,image/jpeg,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>
          )}

          {tab === 'manual' && (
            <div className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#5C5850]">
                    {t("Sug'urta kompaniyasi")}
                  </label>
                  <input
                    type="text"
                    required
                    value={insurerName}
                    onChange={(e) => setInsurerName(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#DDD7CA] px-3 py-2 text-sm text-[#1C1B18] focus:border-[#1F4E5F] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C5850]">
                    {t("Polis raqami")}
                  </label>
                  <input
                    type="text"
                    required
                    value={policyNumber}
                    onChange={(e) => setPolicyNumber(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#DDD7CA] font-mono px-3 py-2 text-sm text-[#1C1B18] focus:border-[#1F4E5F] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C5850]">
                    {t("Boshlanish sanasi")}
                  </label>
                  <input
                    type="date"
                    value={effectiveDate}
                    onChange={(e) => setEffectiveDate(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#DDD7CA] font-mono px-3 py-2 text-sm text-[#1C1B18] focus:border-[#1F4E5F] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C5850]">
                    {t("Tugash sanasi")}
                  </label>
                  <input
                    type="date"
                    required
                    value={expirationDate}
                    onChange={(e) => setExpirationDate(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#DDD7CA] font-mono px-3 py-2 text-sm text-[#1C1B18] focus:border-[#1F4E5F] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-[#5C5850]">
                    {t("GL har holat ($)")}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={50000}
                    value={glEachOccurrence}
                    onChange={(e) => setGlEachOccurrence(Number(e.target.value))}
                    className="mt-1 w-full rounded-md border border-[#DDD7CA] font-mono px-3 py-2 text-sm tabular-nums focus:border-[#1F4E5F] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C5850]">
                    {t("GL jami ($)")}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={50000}
                    value={glAggregate}
                    onChange={(e) => setGlAggregate(Number(e.target.value))}
                    className="mt-1 w-full rounded-md border border-[#DDD7CA] font-mono px-3 py-2 text-sm tabular-nums focus:border-[#1F4E5F] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C5850]">
                    {t("Avto CSL ($)")}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={50000}
                    value={autoLimit}
                    onChange={(e) => setAutoLimit(Number(e.target.value))}
                    className="mt-1 w-full rounded-md border border-[#DDD7CA] font-mono px-3 py-2 text-sm tabular-nums focus:border-[#1F4E5F] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C5850]">
                    {t("Ishchilar WC ($)")}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={50000}
                    value={wcLimit}
                    onChange={(e) => setWcLimit(Number(e.target.value))}
                    className="mt-1 w-full rounded-md border border-[#DDD7CA] font-mono px-3 py-2 text-sm tabular-nums focus:border-[#1F4E5F] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C5850]">
                    {t("Umbrella ($)")}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={100000}
                    value={umbrellaLimit}
                    onChange={(e) => setUmbrellaLimit(Number(e.target.value))}
                    className="mt-1 w-full rounded-md border border-[#DDD7CA] font-mono px-3 py-2 text-sm tabular-nums focus:border-[#1F4E5F] focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-2 border-t border-[#DDD7CA] pt-3">
                <label className="flex items-center justify-between text-sm cursor-pointer">
                  <span>{t("Additional Insured (CG 20 10 / CG 20 37)")}</span>
                  <input
                    type="checkbox"
                    checked={hasAdditionalInsured}
                    onChange={(e) => setHasAdditionalInsured(e.target.checked)}
                    className="h-4 w-4 accent-[#1F4E5F]"
                  />
                </label>
                <label className="flex items-center justify-between text-sm cursor-pointer">
                  <span>{t("Primary & Non-Contributory")}</span>
                  <input
                    type="checkbox"
                    checked={hasPrimaryNonContributory}
                    onChange={(e) => setHasPrimaryNonContributory(e.target.checked)}
                    className="h-4 w-4 accent-[#1F4E5F]"
                  />
                </label>
                <label className="flex items-center justify-between text-sm cursor-pointer">
                  <span>{t("Waiver of Subrogation")}</span>
                  <input
                    type="checkbox"
                    checked={hasWaiverSubrogation}
                    onChange={(e) => setHasWaiverSubrogation(e.target.checked)}
                    className="h-4 w-4 accent-[#1F4E5F]"
                  />
                </label>
              </div>
            </div>
          )}

          <div className="mt-6 flex items-center justify-end gap-3 border-t border-[#DDD7CA] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-[#DDD7CA] px-4 py-2 text-sm font-medium text-[#5C5850] hover:bg-[#F6F4EF] cursor-pointer"
            >
              {t("Bekor qilish")}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-md bg-[#1F4E5F] px-5 py-2 text-sm font-medium text-white hover:bg-[#173B48] disabled:opacity-60 cursor-pointer"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? t("Sertifikat tekshirilmoqda…") : t("Auditni ishga tushirish")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
