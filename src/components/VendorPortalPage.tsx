import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  Upload,
  FileText,
  Loader2,
} from 'lucide-react';
import type { AuditFinding, ComplianceStatus } from '../types';
import { formatCurrency, SAMPLE_ACORD_TEXT, STATUS_META } from '../lib/format';
import { ScriptSwitcher, useUzbekScript } from '../lib/uzbek';

interface PublicPortalInfo {
  organizationName: string;
  projectName: string;
  projectLocation: string;
  vendorCompanyName: string;
  tradeCategory: string;
  complianceStatus: ComplianceStatus;
  requirements: {
    minGlOccurrence: number;
    minGlAggregate: number;
    minAutoLimit: number;
    minWcLimit: number;
    minUmbrellaLimit: number;
    requireAdditionalInsured: boolean;
    requirePrimaryNonContributory: boolean;
    requireWaiverSubrogation: boolean;
  };
}

interface VendorPortalPageProps {
  token: string;
  onExitPortal: () => void;
}

export const VendorPortalPage: React.FC<VendorPortalPageProps> = ({
  token,
  onExitPortal,
}) => {
  const { t } = useUzbekScript();
  const [info, setInfo] = useState<PublicPortalInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [tab, setTab] = useState<'file' | 'text'>('file');
  const [certificateText, setCertificateText] = useState('');
  const [fileInfo, setFileInfo] = useState<{
    name: string;
    mimeType: string;
    base64: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    complianceStatus: ComplianceStatus;
    findings: AuditFinding[];
    aiSummary: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/public/submit/${encodeURIComponent(token)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Yuklash havolasi topilmadi');
        if (active) setInfo(data);
      })
      .catch((err) => {
        if (active) setLoadError(err instanceof Error ? err.message : 'Portalni yuklab bo‘lmadi');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSubmitError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setSubmitError(t("Maksimal fayl hajmi 8 MB."));
      return;
    }
    const allowed = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setSubmitError(t("Iltimos, PDF, PNG, JPG yoki WEBP fayl yuklang."));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      setFileInfo({ name: file.name, mimeType: file.type, base64 });
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (tab === 'file' && !fileInfo) {
      setSubmitError(t("Avval ACORD 25 PDF yoki rasmini tanlang."));
      return;
    }
    if (tab === 'text' && certificateText.trim().length < 20) {
      setSubmitError(t("Yuborishdan oldin sertifikat matnini kiriting."));
      return;
    }

    setSubmitting(true);
    try {
      const payload =
        tab === 'file' && fileInfo
          ? {
              mode: 'ai_document',
              fileBase64: fileInfo.base64,
              mimeType: fileInfo.mimeType,
              fileName: fileInfo.name,
            }
          : {
              mode: 'ai_document',
              certificateText: certificateText.trim(),
              fileName: 'Portal_Text_Submission.txt',
            };

      const res = await fetch(`/api/public/submit/${encodeURIComponent(token)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Yuborishda xatolik');

      setResult({
        complianceStatus: data.evaluated.complianceStatus,
        findings: data.evaluated.findings,
        aiSummary: data.certificate.aiSummary,
      });
      if (info) {
        setInfo({ ...info, complianceStatus: data.evaluated.complianceStatus });
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : t("Yuborish xatosi"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F4EF] text-[#1C1B18]">
      <header className="border-b border-[#DDD7CA] bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-6 py-4">
          <div className="font-display text-lg font-bold tracking-tight text-[#1C1B18]">
            ClearCert
          </div>
          <div className="flex items-center gap-4">
            <ScriptSwitcher compact />
            <button
              type="button"
              onClick={onExitPortal}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C5850] hover:text-[#1C1B18] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {t("ClearCert ga qaytish")}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-10">
        {loading && (
          <div className="rounded-lg border border-[#DDD7CA] bg-white p-8 text-center text-sm text-[#5C5850]">
            {t("Loyiha sug'urta talablari yuklanmoqda…")}
          </div>
        )}

        {loadError && (
          <div className="rounded-lg border border-[#B91C1C]/30 bg-white p-8">
            <h1 className="font-display text-xl font-bold text-[#1C1B18]">
              {t("Yuklash havolasi mavjud emas")}
            </h1>
            <p className="mt-2 text-sm text-[#B91C1C]">{t(loadError)}</p>
          </div>
        )}

        {info && (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5 space-y-5">
              <div className="rounded-lg border border-[#DDD7CA] bg-white p-6">
                <div className="text-xs text-[#5C5850]">
                  {t(`So'rovchi: ${info.organizationName}`)}
                </div>
                <h1 className="mt-1 font-display text-xl font-bold text-[#1C1B18]">
                  {t(info.vendorCompanyName)}
                </h1>
                <div className="mt-1 text-xs text-[#5C5850]">
                  {t(info.projectName)} · {t(info.tradeCategory)}
                </div>

                <div className="mt-4 border-t border-[#DDD7CA] pt-4 flex items-center justify-between text-xs">
                  <span className="text-[#5C5850]">{t("Joriy holat")}</span>
                  <span className={`font-semibold ${STATUS_META[info.complianceStatus].textClass}`}>
                    {t(STATUS_META[info.complianceStatus].label)}
                  </span>
                </div>
              </div>

              <div className="rounded-lg border border-[#DDD7CA] bg-white p-6">
                <h2 className="font-display text-sm font-semibold text-[#1C1B18]">
                  {t("Loyiha qoplama talablari")}
                </h2>
                <div className="mt-4 space-y-2.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#5C5850]">{t("GL har holat")}</span>
                    <span className="font-mono font-medium tabular-nums">
                      {formatCurrency(info.requirements.minGlOccurrence)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#5C5850]">{t("GL yillik jami")}</span>
                    <span className="font-mono font-medium tabular-nums">
                      {formatCurrency(info.requirements.minGlAggregate)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#5C5850]">{t("Avto javobgarlik (CSL)")}</span>
                    <span className="font-mono font-medium tabular-nums">
                      {formatCurrency(info.requirements.minAutoLimit)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#5C5850]">{t("Ishchilar sug'urtasi (WC)")}</span>
                    <span className="font-mono font-medium tabular-nums">
                      {formatCurrency(info.requirements.minWcLimit)}
                    </span>
                  </div>
                  {info.requirements.minUmbrellaLimit > 0 && (
                    <div className="flex justify-between">
                      <span className="text-[#5C5850]">{t("Qo'shimcha / Umbrella")}</span>
                      <span className="font-mono font-medium tabular-nums">
                        {formatCurrency(info.requirements.minUmbrellaLimit)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-4 border-t border-[#DDD7CA] pt-4 space-y-1.5 text-xs text-[#1C1B18]">
                  <div className="font-semibold text-[#5C5850]">
                    {t("Majburiy qo'shimcha shartlar")}
                  </div>
                  {info.requirements.requireAdditionalInsured && (
                    <div>• {t("Additional Insured (CG 20 10 / CG 20 37)")}</div>
                  )}
                  {info.requirements.requirePrimaryNonContributory && (
                    <div>• {t("Primary & Non-Contributory bandi")}</div>
                  )}
                  {info.requirements.requireWaiverSubrogation && (
                    <div>• {t("Waiver of Subrogation")}</div>
                  )}
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-6">
              <form
                onSubmit={handleSubmit}
                className="rounded-lg border border-[#DDD7CA] bg-white p-6"
              >
                <h2 className="font-display text-lg font-bold text-[#1C1B18]">
                  {t("Sug'urta sertifikatini (COI) yuborish")}
                </h2>
                <p className="mt-1 text-xs text-[#5C5850]">
                  {t("Ro'yxatdan o'tish talab etilmaydi. Hujjat loyiha limitlariga darhol solishtiriladi.")}
                </p>

                <div className="mt-4 flex gap-1 rounded-md border border-[#DDD7CA] bg-[#F6F4EF] p-1">
                  <button
                    type="button"
                    onClick={() => setTab('file')}
                    className={`inline-flex flex-1 items-center justify-center gap-2 rounded px-3 py-2 text-xs font-medium cursor-pointer ${
                      tab === 'file' ? 'bg-white text-[#1C1B18] shadow-xs' : 'text-[#5C5850]'
                    }`}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {t("PDF / Rasm yuklash")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('text')}
                    className={`inline-flex flex-1 items-center justify-center gap-2 rounded px-3 py-2 text-xs font-medium cursor-pointer ${
                      tab === 'text' ? 'bg-white text-[#1C1B18] shadow-xs' : 'text-[#5C5850]'
                    }`}
                  >
                    <FileText className="h-3.5 w-3.5" />
                    {t("Matnni joylash")}
                  </button>
                </div>

                {submitError && (
                  <div className="mt-4 rounded-md border border-[#B91C1C]/30 bg-[#B91C1C]/8 px-3.5 py-2.5 text-xs text-[#B91C1C]">
                    {t(submitError)}
                  </div>
                )}

                {tab === 'file' ? (
                  <label className="mt-4 flex flex-col items-center justify-center rounded-lg border border-dashed border-[#1F4E5F]/40 bg-[#F6F4EF]/60 px-6 py-10 text-center cursor-pointer hover:bg-[#EDE9DF]/60">
                    <Upload className="h-6 w-6 text-[#1F4E5F]" />
                    <span className="mt-2.5 text-sm font-medium text-[#1C1B18]">
                      {fileInfo ? fileInfo.name : t("ACORD 25 PDF yoki rasmni tanlang")}
                    </span>
                    <span className="mt-1 text-xs text-[#5C5850]">
                      {t("PDF, PNG, JPG — 8 MB gacha")}
                    </span>
                    <input
                      type="file"
                      accept="application/pdf,image/png,image/jpeg,image/webp"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                ) : (
                  <div className="mt-4">
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setCertificateText(SAMPLE_ACORD_TEXT)}
                        className="text-xs font-medium text-[#1F4E5F] hover:underline cursor-pointer"
                      >
                        {t("Namuna ACORD 25 yuklash")}
                      </button>
                    </div>
                    <textarea
                      rows={8}
                      value={certificateText}
                      onChange={(e) => setCertificateText(e.target.value)}
                      placeholder={t("Sertifikat matnini shu yerga joylang...")}
                      className="mt-1.5 w-full rounded-md border border-[#DDD7CA] bg-[#F6F4EF]/40 p-3 font-mono text-xs focus:border-[#1F4E5F] focus:outline-none"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#1F4E5F] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#173B48] disabled:opacity-60 cursor-pointer"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {submitting ? t("Sertifikat tekshirilmoqda…") : t("Yuborish va tekshirish")}
                </button>
              </form>

              {result && (
                <div className="rounded-lg border border-[#DDD7CA] bg-white p-6">
                  <div className="flex items-center justify-between border-b border-[#DDD7CA] pb-4">
                    <div className="font-display text-base font-bold text-[#1C1B18]">
                      {t("Tezkor tekshiruv natijasi")}
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                        STATUS_META[result.complianceStatus].textClass
                      }`}
                    >
                      {result.complianceStatus === 'compliant' ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <AlertTriangle className="h-4 w-4" />
                      )}
                      {t(STATUS_META[result.complianceStatus].label)}
                    </span>
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-[#5C5850]">
                    {t(result.aiSummary)}
                  </p>
                  <div className="mt-4 space-y-2">
                    {result.findings.map((f) => (
                      <div
                        key={f.code}
                        className="flex items-start justify-between gap-4 border-t border-[#DDD7CA] pt-2.5 text-xs"
                      >
                        <div>
                          <div className="font-medium text-[#1C1B18]">{t(f.label)}</div>
                          <div className="text-[#5C5850]">{t(f.detail)}</div>
                        </div>
                        <span
                          className={`shrink-0 font-mono font-semibold ${
                            f.severity === 'pass'
                              ? 'text-[#15803D]'
                              : f.severity === 'warning'
                                ? 'text-[#B45309]'
                                : 'text-[#B91C1C]'
                          }`}
                        >
                          {f.severity === 'pass'
                            ? t("MOS")
                            : f.severity === 'warning'
                              ? t("OGOH")
                              : t("XATO")}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
