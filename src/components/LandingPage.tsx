import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  AlertTriangle,
  ShieldCheck,
  FileText,
  Calculator,
  Building2,
} from 'lucide-react';
import { formatCurrency } from '../lib/format';
import { ScriptSwitcher, useUzbekScript } from '../lib/uzbek';

interface LandingPageProps {
  isAuthenticated: boolean;
  authLoading: boolean;
  authError: string | null;
  onSignIn: () => void;
  onOpenWorkspace: () => void;
}

const HERO_IMG = '/src/assets/images/hero_architectural_site_1796905023431.jpg';
const DESK_IMG = '/src/assets/images/endorsement_review_desk_1796905022519.jpg';
const AVATAR_IMG = '/src/assets/images/avatar_gc_director_1796905023115.jpg';

export const LandingPage: React.FC<LandingPageProps> = ({
  isAuthenticated,
  authLoading,
  authError,
  onSignIn,
  onOpenWorkspace,
}) => {
  const { t } = useUzbekScript();

  const [simGlOcc, setSimGlOcc] = useState(1000000);
  const [simAi, setSimAi] = useState(true);
  const [simPnc, setSimPnc] = useState(false);
  const [simWos, setSimWos] = useState(false);

  const [activeSubs, setActiveSubs] = useState(45);
  const [hoursPerSubPerYear, setHoursPerSubPerYear] = useState(1.5);
  const [hourlyStaffCost, setHourlyStaffCost] = useState(48);

  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly');

  const simGaps: string[] = [];
  if (simGlOcc < 1000000) simGaps.push("Umumiy javobgarlik limiti $1,000,000 minimumdan past");
  if (!simAi) simGaps.push("Additional Insured (CG 20 10 / CG 20 37) sharti yo'q");
  if (!simPnc) simGaps.push("Primary & Non-Contributory bandi kiritilmagan");
  if (!simWos) simGaps.push("Waiver of Subrogation sharti tasdiqlanmagan");

  const annualHoursSaved = Math.round(activeSubs * hoursPerSubPerYear * 0.8);
  const annualLaborSaved = Math.round(annualHoursSaved * hourlyStaffCost);
  const recommendedPlanCost = activeSubs <= 25 ? 49 * 12 : activeSubs <= 125 ? 129 * 12 : 249 * 12;

  const primaryCtaAction = isAuthenticated ? onOpenWorkspace : onSignIn;

  return (
    <div className="min-h-screen bg-[#F6F4EF] text-[#1C1B18]">
      {/* Top Bar Contract: 3 zones */}
      <header className="sticky top-0 z-40 border-b border-[#DDD7CA] bg-[#F6F4EF]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-8 px-6 py-4">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-[#1C1B18] whitespace-nowrap shrink-0"
          >
            ClearCert
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5C5850]">
            <a
              href="#endorsements"
              className="hover:text-[#1C1B18] transition-colors whitespace-nowrap shrink-0"
            >
              {t("Shartlar auditi")}
            </a>
            <a
              href="#workflow"
              className="hover:text-[#1C1B18] transition-colors whitespace-nowrap shrink-0"
            >
              {t("Ish jarayoni")}
            </a>
            <a
              href="#calculator"
              className="hover:text-[#1C1B18] transition-colors whitespace-nowrap shrink-0"
            >
              {t("ROI kalkulyatori")}
            </a>
            <a
              href="#pricing"
              className="hover:text-[#1C1B18] transition-colors whitespace-nowrap shrink-0"
            >
              {t("Tariflar")}
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={primaryCtaAction}
              disabled={authLoading}
              className="inline-flex items-center gap-2 rounded-md bg-[#1F4E5F] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#173B48] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F4E5F] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAuthenticated
                ? t("Kabinetga kirish")
                : authLoading
                  ? t("Kirilmoqda…")
                  : t("Kirish")}
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {authError && (
          <div className="mx-auto mt-4 max-w-[1200px] px-6">
            <div className="rounded-md border border-[#B91C1C]/30 bg-[#B91C1C]/8 px-4 py-3 text-sm text-[#B91C1C]">
              {authError}
            </div>
          </div>
        )}

        {/* Hero Split */}
        <section className="mx-auto max-w-[1200px] px-6 pt-10 pb-12 lg:pt-14 lg:pb-16">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-stretch">
            <div className="flex flex-col justify-between lg:col-span-6">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs font-medium text-[#5C5850]">
                    {t("Bosh pudratchilar va tijorat mulk boshqaruvchilari uchun")}
                  </p>
                  <ScriptSwitcher compact />
                </div>

                <h1
                  className="mt-4 font-display font-bold tracking-tight text-[#1C1B18]"
                  style={{
                    fontSize: 'clamp(2.15rem, 3.8vw, 3.35rem)',
                    lineHeight: 1.1,
                    textWrap: 'balance',
                  }}
                >
                  {t("Qo'shimcha shartlari tekshirilmagan ACORD 25 sanalariga ishonib qolmang.")}
                </h1>
                <p className="mt-5 max-w-[54ch] text-base leading-relaxed text-[#5C5850]">
                  {t(
                    "ClearCert yuklangan har bir subpudratchi sug'urta sertifikatini (COI) tahlil qiladi, aniq limitlar va ISO qo'shimcha shartlarini (CG 20 10, CG 20 37, Waiver of Subrogation) tekshiradi hamda pudratchilar uchun bir bosishda yuklash havolasini beradi.",
                  )}
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={primaryCtaAction}
                    disabled={authLoading}
                    className="inline-flex items-center gap-2 rounded-md bg-[#1F4E5F] px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-[#173B48] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F4E5F] disabled:opacity-60 whitespace-nowrap cursor-pointer"
                  >
                    {isAuthenticated
                      ? t("Nazorat paneliga o'tish")
                      : t("Google bilan boshlash")}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <a
                    href="#endorsements"
                    className="inline-flex items-center gap-2 rounded-md border border-[#DDD7CA] bg-white px-5 py-3 text-sm font-medium text-[#1C1B18] transition-colors hover:bg-[#EDE9DF] whitespace-nowrap"
                  >
                    {t("Audit simulatorini sinash")}
                  </a>
                </div>
              </div>

              <div className="mt-10 border-t border-[#DDD7CA] pt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#5C5850]">
                <span>{t("Yillik majburiy shartnomasiz")}</span>
                <span aria-hidden="true">·</span>
                <span>{t("Pudratchilar ro'yxatdan o'tmaydi")}</span>
                <span aria-hidden="true">·</span>
                <span>{t("Oyiga $49 dan boshlanadi")}</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-72 w-full overflow-hidden rounded-lg border border-[#DDD7CA] bg-[#EDE9DF] lg:h-full lg:min-h-[420px]">
                <img
                  src={HERO_IMG}
                  alt={t("Tijorat qurilish obyekti ko'rinishi")}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1C1B18]/80 via-[#1C1B18]/30 to-transparent p-6">
                  <p className="text-xs font-medium text-[#F6F4EF]/85">
                    {t("Obyektga kirish nazorati · Ish boshlashdan oldingi audit")}
                  </p>
                  <p className="mt-1 text-sm font-medium text-white">
                    {t(
                      "Da'vo yoki audit kelishidan oldin subpudratchi sug'urtasidagi bo'shliqlarni aniqlang.",
                    )}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 4-column benchmark strip */}
          <div className="mt-10 grid grid-cols-1 divide-y divide-[#DDD7CA] rounded-lg border border-[#DDD7CA] bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
            <div className="p-5">
              <div className="font-mono text-2xl font-semibold text-[#1C1B18] tabular-nums">
                &lt; 15 {t("sek")}
              </div>
              <p className="mt-1 text-xs text-[#5C5850]">
                {t("ACORD 25 va qo'shimcha shartlar auditi tezligi")}
              </p>
            </div>
            <div className="p-5">
              <div className="font-mono text-2xl font-semibold text-[#1C1B18] tabular-nums">
                3 {t("Band")}
              </div>
              <p className="mt-1 text-xs text-[#5C5850]">
                {t("CG 20 10/37, Primary & Non-Contributory, Waiver nazorati")}
              </p>
            </div>
            <div className="p-5">
              <div className="font-mono text-2xl font-semibold text-[#1C1B18] tabular-nums">
                0 {t("Parol")}
              </div>
              <p className="mt-1 text-xs text-[#5C5850]">
                {t("Subpudratchilar maxsus havola orqali kirishsiz yuklaydi")}
              </p>
            </div>
            <div className="p-5">
              <div className="font-mono text-2xl font-semibold text-[#1C1B18] tabular-nums">
                $49/{t("oy")}
              </div>
              <p className="mt-1 text-xs text-[#5C5850]">
                {t("Sotuv qo'ng'iroqlarisiz aniq va shaffof tariflar")}
              </p>
            </div>
          </div>
        </section>

        {/* Interactive Endorsement Audit Simulator */}
        <section id="endorsements" className="border-t border-[#DDD7CA] bg-white py-16">
          <div className="mx-auto max-w-[1200px] px-6">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <p className="text-xs font-medium text-[#1F4E5F]">
                  {t("Interaktiv mexanizm sinovi")}
                </p>
                <h2
                  className="mt-2 font-display text-3xl font-bold tracking-tight text-[#1C1B18]"
                  style={{ textWrap: 'balance' }}
                >
                  {t("Muddati o'tmagan ACORD 25 nega baribir auditdan yiqiladi?")}
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-[#5C5850]">
                  {t(
                    "Oddiy taqvim eslatmalari faqat polis tugash sanasini ko'rsatadi. Agar subpudratchi polisida Additional Insured yoki Primary & Non-Contributory bandi bo'lmasa, zararni sizning kompaniyangiz qoplaydi.",
                  )}
                </p>

                <div className="mt-6 space-y-3 border-t border-[#DDD7CA] pt-6">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-[#1C1B18]">
                      {t("Umumiy javobgarlik (har bir holat)")}
                    </span>
                    <div className="flex items-center gap-1 rounded-md bg-[#EDE9DF] p-1">
                      {[500000, 1000000, 2000000].map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setSimGlOcc(val)}
                          className={`rounded px-2.5 py-1 font-mono text-xs tabular-nums transition-colors cursor-pointer ${
                            simGlOcc === val
                              ? 'bg-white text-[#1C1B18] shadow-xs'
                              : 'text-[#5C5850] hover:text-[#1C1B18]'
                          }`}
                        >
                          {val === 500000 ? '$500k' : val === 1000000 ? '$1M' : '$2M'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="flex items-center justify-between rounded-md border border-[#DDD7CA] px-4 py-3 text-sm cursor-pointer hover:bg-[#F6F4EF]">
                    <span>{t("Additional Insured (CG 20 10 / CG 20 37)")}</span>
                    <input
                      type="checkbox"
                      checked={simAi}
                      onChange={(e) => setSimAi(e.target.checked)}
                      className="h-4 w-4 accent-[#1F4E5F]"
                    />
                  </label>

                  <label className="flex items-center justify-between rounded-md border border-[#DDD7CA] px-4 py-3 text-sm cursor-pointer hover:bg-[#F6F4EF]">
                    <span>{t("Primary & Non-Contributory sharti")}</span>
                    <input
                      type="checkbox"
                      checked={simPnc}
                      onChange={(e) => setSimPnc(e.target.checked)}
                      className="h-4 w-4 accent-[#1F4E5F]"
                    />
                  </label>

                  <label className="flex items-center justify-between rounded-md border border-[#DDD7CA] px-4 py-3 text-sm cursor-pointer hover:bg-[#F6F4EF]">
                    <span>{t("Waiver of Subrogation (subrogatsiyadan voz kechish)")}</span>
                    <input
                      type="checkbox"
                      checked={simWos}
                      onChange={(e) => setSimWos(e.target.checked)}
                      className="h-4 w-4 accent-[#1F4E5F]"
                    />
                  </label>
                </div>
              </div>

              <div className="lg:col-span-7">
                <div className="rounded-lg border border-[#DDD7CA] bg-[#F6F4EF] p-6">
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DDD7CA] pb-4">
                    <div>
                      <div className="text-xs text-[#5C5850]">
                        {t("Loyiha shabloni · Harborview Medical Annex ($1M minimal)")}
                      </div>
                      <div className="mt-1 font-display text-lg font-semibold text-[#1C1B18]">
                        {t("Avtomatik audit xulosasi")}
                      </div>
                    </div>
                    <div
                      className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                        simGaps.length === 0
                          ? 'border-[#15803D]/30 bg-[#15803D]/10 text-[#15803D]'
                          : 'border-[#B91C1C]/30 bg-[#B91C1C]/10 text-[#B91C1C]'
                      }`}
                    >
                      {simGaps.length === 0 ? (
                        <>
                          <ShieldCheck className="h-4 w-4" />
                          {t("Obyektga ruxsat · Talabga mos")}
                        </>
                      ) : (
                        <>
                          <AlertTriangle className="h-4 w-4" />
                          {t(`Ishni to'xtatish · ${simGaps.length} ta kamchilik`)}
                        </>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 space-y-3">
                    <div className="flex items-center justify-between border-b border-[#DDD7CA] pb-3 text-sm">
                      <span className="text-[#5C5850]">{t("Umumiy javobgarlik (har bir holat)")}</span>
                      <span className="font-mono font-medium text-[#1C1B18] tabular-nums">
                        {formatCurrency(simGlOcc)} / $1,000,000
                      </span>
                    </div>
                    <div className="flex items-center justify-between border-b border-[#DDD7CA] pb-3 text-sm">
                      <span className="text-[#5C5850]">{t("Additional Insured (CG 20 10/37)")}</span>
                      <span
                        className={`font-medium ${simAi ? 'text-[#15803D]' : 'text-[#B91C1C]'}`}
                      >
                        {simAi ? t("Tasdiqlandi") : t("Mavjud emas")}
                      </span>
                    </div>
                    <div className="flex items-center justify-between border-b border-[#DDD7CA] pb-3 text-sm">
                      <span className="text-[#5C5850]">{t("Primary & Non-Contributory")}</span>
                      <span
                        className={`font-medium ${simPnc ? 'text-[#15803D]' : 'text-[#B91C1C]'}`}
                      >
                        {simPnc ? t("Tasdiqlandi") : t("Mavjud emas")}
                      </span>
                    </div>
                    <div className="flex items-center justify-between pb-1 text-sm">
                      <span className="text-[#5C5850]">{t("Waiver of Subrogation")}</span>
                      <span
                        className={`font-medium ${simWos ? 'text-[#15803D]' : 'text-[#B91C1C]'}`}
                      >
                        {simWos ? t("Tasdiqlandi") : t("Mavjud emas")}
                      </span>
                    </div>
                  </div>

                  {simGaps.length > 0 && (
                    <div className="mt-5 rounded-md border border-[#B91C1C]/25 bg-white p-4">
                      <div className="text-xs font-semibold text-[#B91C1C]">
                        {t("Avtomatik tayyorlangan broker so'rovi")}
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-[#5C5850]">
                        {t(
                          `"Harborview Medical Annex obyektida ish boshlashdan oldin sug'urta brokeringizdan quyidagi kamchiliklar tuzatilgan ACORD 25 oling: ${simGaps.join('; ')}. Yangi hujjatni maxsus havola orqali yuklang."`,
                        )}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Workflow & Editorial Capabilities */}
        <section id="workflow" className="border-t border-[#DDD7CA] py-16">
          <div className="mx-auto max-w-[1200px] px-6">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-6 space-y-8">
                <div>
                  <p className="text-xs font-medium text-[#1F4E5F]">
                    {t("To'liq ish arxitekturasi")}
                  </p>
                  <h2
                    className="mt-2 font-display text-3xl font-bold tracking-tight text-[#1C1B18]"
                    style={{ textWrap: 'balance' }}
                  >
                    {t("Excel jadvallari va cheksiz xat yozishmalarni almashtirish uchun qurilgan")}
                  </h2>
                </div>

                <div className="space-y-6">
                  <div className="border-t border-[#DDD7CA] pt-5">
                    <h3 className="font-display text-lg font-semibold text-[#1C1B18]">
                      {t("01. Loyihaga xos sug'urta shablonlari")}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#5C5850]">
                      {t(
                        "Har bir qurilish obyekti yoki tijorat binosi uchun umumiy javobgarlik, avto, ishchilar sug'urtasi va Umbrella limitlarini hamda majburiy ISO shartlarini belgilang.",
                      )}
                    </p>
                  </div>

                  <div className="border-t border-[#DDD7CA] pt-5">
                    <h3 className="font-display text-lg font-semibold text-[#1C1B18]">
                      {t("02. Subpudratchilar uchun kirishsiz yuklash havolasi")}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#5C5850]">
                      {t(
                        "Pudratchi yoki brokerga noyob havola yuboring. Ular akkaunt ochmasdan PDF yoki rasm yuklaydi va yetishmayotgan bandlarni darhol ko'radi.",
                      )}
                    </p>
                  </div>

                  <div className="border-t border-[#DDD7CA] pt-5">
                    <h3 className="font-display text-lg font-semibold text-[#1C1B18]">
                      {t("03. Auditga tayyor reyestr va xabarnomalar")}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#5C5850]">
                      {t(
                        "Bir bosishda aniq kamchiliklar ko'rsatilgan xabarnoma yarating, barcha yozishmalar tarixini saqlang va auditorlar uchun toza CSV hisobot yuklab oling.",
                      )}
                    </p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 space-y-6">
                <div className="overflow-hidden rounded-lg border border-[#DDD7CA] bg-[#EDE9DF]">
                  <img
                    src={DESK_IMG}
                    alt={t("Loyiha chizmalari va texnik hujjatlar stoli")}
                    referrerPolicy="no-referrer"
                    className="h-72 w-full object-cover"
                  />
                </div>

                <div className="rounded-lg border border-[#DDD7CA] bg-white p-6">
                  <p className="text-sm leading-relaxed text-[#1C1B18]">
                    {t(
                      '"Koordinatorlarimiz har juma kuni ACORD PDF fayllarini Excel bilan solishtirib o‘tirar edi. ClearCert yuklash paytidayoq yetishmayotgan CG 20 37 shartini aniqlaydi va pudratchilar obyektga chiqmasidan hujjatni tuzatadi."',
                    )}
                  </p>
                  <div className="mt-4 flex items-center gap-3">
                    <img
                      src={AVATAR_IMG}
                      alt="Daniel Takahashi"
                      referrerPolicy="no-referrer"
                      className="h-10 w-10 rounded-full object-cover border border-[#DDD7CA]"
                    />
                    <div className="text-xs">
                      <div className="font-semibold text-[#1C1B18]">Daniel Takahashi</div>
                      <div className="text-[#5C5850]">
                        {t("Operatsiyalar direktori · Cascade Pacific Builders")}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ROI & Time-Saved Calculator */}
        <section id="calculator" className="border-t border-[#DDD7CA] bg-white py-16">
          <div className="mx-auto max-w-[1200px] px-6">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-5">
                <div className="inline-flex items-center gap-2 text-xs font-medium text-[#1F4E5F]">
                  <Calculator className="h-4 w-4" />
                  <span>{t("Xarajatlar kalkulyatori")}</span>
                </div>
                <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#1C1B18]">
                  {t("Qo'lda COI tekshirish jamoangizga qanchaga tushishini hisoblang")}
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#5C5850]">
                  {t(
                    "Faol subpudratchilar soni va xodim soatlik stavkasini tanlab, yiliga qancha ish soati va mablag' tejashingizni ko'ring.",
                  )}
                </p>
              </div>

              <div className="lg:col-span-7">
                <div className="rounded-lg border border-[#DDD7CA] bg-[#F6F4EF] p-6">
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-medium text-[#5C5850]">
                        {t("Faol subpudratchilar")}
                      </label>
                      <input
                        type="range"
                        min={10}
                        max={250}
                        step={5}
                        value={activeSubs}
                        onChange={(e) => setActiveSubs(Number(e.target.value))}
                        className="mt-2 w-full accent-[#1F4E5F]"
                      />
                      <div className="mt-1 font-mono text-lg font-semibold text-[#1C1B18] tabular-nums">
                        {activeSubs} {t("ta pudratchi")}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#5C5850]">
                        {t("Yillik qo'lda sarf (soat)")}
                      </label>
                      <input
                        type="range"
                        min={0.5}
                        max={4}
                        step={0.5}
                        value={hoursPerSubPerYear}
                        onChange={(e) => setHoursPerSubPerYear(Number(e.target.value))}
                        className="mt-2 w-full accent-[#1F4E5F]"
                      />
                      <div className="mt-1 font-mono text-lg font-semibold text-[#1C1B18] tabular-nums">
                        {hoursPerSubPerYear} {t("soat")}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#5C5850]">
                        {t("Xodim stavkasi ($/soat)")}
                      </label>
                      <input
                        type="range"
                        min={25}
                        max={95}
                        step={1}
                        value={hourlyStaffCost}
                        onChange={(e) => setHourlyStaffCost(Number(e.target.value))}
                        className="mt-2 w-full accent-[#1F4E5F]"
                      />
                      <div className="mt-1 font-mono text-lg font-semibold text-[#1C1B18] tabular-nums">
                        ${hourlyStaffCost}/{t("soat")}
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 grid grid-cols-1 gap-4 border-t border-[#DDD7CA] pt-5 sm:grid-cols-3">
                    <div>
                      <div className="text-xs text-[#5C5850]">{t("Tejalgan soat / yil")}</div>
                      <div className="mt-1 font-mono text-2xl font-semibold text-[#1C1B18] tabular-nums">
                        {annualHoursSaved} {t("soat")}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-[#5C5850]">{t("Tejalgan mablag' / yil")}</div>
                      <div className="mt-1 font-mono text-2xl font-semibold text-[#15803D] tabular-nums">
                        {formatCurrency(annualLaborSaved)}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-[#5C5850]">{t("ClearCert yillik narxi")}</div>
                      <div className="mt-1 font-mono text-2xl font-semibold text-[#1F4E5F] tabular-nums">
                        {formatCurrency(recommendedPlanCost)}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Transparent Pricing Matrix */}
        <section id="pricing" className="border-t border-[#DDD7CA] py-16">
          <div className="mx-auto max-w-[1200px] px-6">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div>
                <p className="text-xs font-medium text-[#1F4E5F]">
                  {t("Shaffof mustaqil tariflar")}
                </p>
                <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#1C1B18]">
                  {t("Aniq oylik tariflar. Yashirin to'lovlarsiz.")}
                </h2>
              </div>

              <div className="flex items-center gap-1 rounded-md border border-[#DDD7CA] bg-white p-1">
                <button
                  type="button"
                  onClick={() => setBillingCycle('monthly')}
                  className={`rounded px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    billingCycle === 'monthly'
                      ? 'bg-[#1F4E5F] text-white'
                      : 'text-[#5C5850] hover:text-[#1C1B18]'
                  }`}
                >
                  {t("Oylik")}
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle('annual')}
                  className={`rounded px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    billingCycle === 'annual'
                      ? 'bg-[#1F4E5F] text-white'
                      : 'text-[#5C5850] hover:text-[#1C1B18]'
                  }`}
                >
                  {t("Yillik (20% chegirma)")}
                </button>
              </div>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
              {[
                {
                  name: 'Starter',
                  audience: "Kichik pudratchilar va boshlang'ich portfellar uchun",
                  monthly: 49,
                  annual: 39,
                  limit: '25 ta faol pudratchigacha',
                  features: [
                    "Cheksiz obyekt va shablonlar",
                    "Gemini AI ACORD 25 va shartlar tahlili",
                    "Pudratchilar uchun ochiq yuklash havolalari",
                    "CSV formatida audit hisobotlari",
                  ],
                },
                {
                  name: 'Growth',
                  audience: "O'rta pudratchilar va mulk boshqaruvchilari uchun",
                  monthly: 129,
                  annual: 103,
                  limit: '125 ta faol pudratchigacha',
                  highlight: true,
                  features: [
                    "Starter imkoniyatlari + 125 ta pudratchi",
                    "Avtomatik kamchilik xabarnomasi va tarixi",
                    "30 kunlik muddat tugash radari",
                    "Tezkor qo'shimcha shartlar diagnostikasi",
                  ],
                },
                {
                  name: 'Portfolio',
                  audience: "Ko'p obyektli qurilish kompaniyalari uchun",
                  monthly: 249,
                  annual: 199,
                  limit: '500 ta faol pudratchigacha',
                  features: [
                    "Growth imkoniyatlari + 500 ta pudratchi",
                    "Umbrella va qo'shimcha limitlar nazorati",
                    "Har bir pudratchi bo'yicha to'liq audit arxivi",
                    "Tashkilot bo'yicha standart siyosat shablonlari",
                  ],
                },
              ].map((tier) => (
                <div
                  key={tier.name}
                  className={`flex flex-col justify-between rounded-lg border bg-white p-6 ${
                    tier.highlight ? 'border-[#1F4E5F]' : 'border-[#DDD7CA]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-xl font-bold text-[#1C1B18]">{tier.name}</h3>
                      {tier.highlight && (
                        <span className="text-xs font-semibold text-[#1F4E5F]">
                          {t("Eng ommabop")}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#5C5850]">{t(tier.audience)}</p>

                    <div className="mt-5 flex items-baseline gap-1.5 border-t border-[#DDD7CA] pt-5">
                      <span className="font-mono text-3xl font-bold text-[#1C1B18] tabular-nums">
                        ${billingCycle === 'annual' ? tier.annual : tier.monthly}
                      </span>
                      <span className="text-xs text-[#5C5850]">
                        / {t("oy")} {billingCycle === 'annual' ? t("(yillik to'lov)") : ''}
                      </span>
                    </div>
                    <div className="mt-1 font-mono text-xs font-medium text-[#1F4E5F]">
                      {t(tier.limit)}
                    </div>

                    <ul className="mt-5 space-y-2.5 border-t border-[#DDD7CA] pt-5 text-sm text-[#1C1B18]">
                      {tier.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2.5">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
                          <span>{t(feat)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={primaryCtaAction}
                    className={`mt-7 w-full rounded-md px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                      tier.highlight
                        ? 'bg-[#1F4E5F] text-white hover:bg-[#173B48]'
                        : 'border border-[#DDD7CA] bg-[#F6F4EF] text-[#1C1B18] hover:bg-[#EDE9DF]'
                    }`}
                  >
                    {isAuthenticated
                      ? t("Tarifni kabinetda boshqarish")
                      : t(`${tier.name} bilan boshlash`)}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#DDD7CA] bg-[#EDE9DF]/60 py-10">
        <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-6 px-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3 text-sm text-[#5C5850]">
            <Building2 className="h-4 w-4 text-[#1F4E5F]" />
            <span className="font-display font-semibold text-[#1C1B18]">ClearCert</span>
            <span aria-hidden="true">·</span>
            <span>{t("Subpudratchilar COI va shartlar nazorati")}</span>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs text-[#5C5850]">
            <a href="#endorsements" className="hover:text-[#1C1B18]">
              {t("Shartlar auditi")}
            </a>
            <a href="#pricing" className="hover:text-[#1C1B18]">
              {t("Tariflar")}
            </a>
            <span className="inline-flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5" />
              {t("ACORD 25 ga mos")}
            </span>
            <ScriptSwitcher compact />
          </div>
        </div>
      </footer>
    </div>
  );
};
