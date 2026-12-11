import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

export interface ProjectRequirements {
  minGlOccurrence: number;
  minGlAggregate: number;
  minAutoLimit: number;
  minWcLimit: number;
  minUmbrellaLimit: number;
  requireAdditionalInsured: boolean;
  requirePrimaryNonContributory: boolean;
  requireWaiverSubrogation: boolean;
}

export interface ExtractedCertificateData {
  insurerName: string;
  policyNumber: string;
  effectiveDate: string; // YYYY-MM-DD
  expirationDate: string; // YYYY-MM-DD
  glEachOccurrence: number;
  glAggregate: number;
  autoLimit: number;
  wcLimit: number;
  umbrellaLimit: number;
  hasAdditionalInsured: boolean;
  hasPrimaryNonContributory: boolean;
  hasWaiverSubrogation: boolean;
  aiSummary: string;
}

export interface AuditFinding {
  code: string;
  category: 'limit' | 'endorsement' | 'expiration';
  severity: 'pass' | 'warning' | 'fail';
  label: string;
  expected: string;
  actual: string;
  detail: string;
}

export interface EvaluatedAudit {
  complianceStatus: 'compliant' | 'expiring_soon' | 'gap_detected' | 'expired';
  findings: AuditFinding[];
  gapCount: number;
}

const currencyFmt = (val: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(val);

export function evaluateCertificateAgainstProject(
  cert: ExtractedCertificateData,
  req: ProjectRequirements,
): EvaluatedAudit {
  const findings: AuditFinding[] = [];
  let hasFail = false;
  let hasWarning = false;

  // 1. Expiration Check
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const expDate = cert.expirationDate ? new Date(`${cert.expirationDate}T00:00:00`) : null;

  if (!expDate || Number.isNaN(expDate.getTime())) {
    hasFail = true;
    findings.push({
      code: 'EXP_MISSING',
      category: 'expiration',
      severity: 'fail',
      label: 'Polis tugash sanasi',
      expected: 'Kelajakdagi amal qiluvchi sana',
      actual: 'Ko‘rsatilmagan yoki o‘qib bo‘lmadi',
      detail: 'Sertifikatda amal qilish muddati tugash sanasi topilmadi.',
    });
  } else {
    const diffDays = Math.ceil((expDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) {
      hasFail = true;
      findings.push({
        code: 'EXP_EXPIRED',
        category: 'expiration',
        severity: 'fail',
        label: 'Polis tugash sanasi',
        expected: 'Amaldagi polis',
        actual: `${Math.abs(diffDays)} kun oldin tugagan (${cert.expirationDate})`,
        detail: 'Sug‘urta polisining muddati tugagan va obyektda himoya mavjud emas.',
      });
    } else if (diffDays <= 30) {
      hasWarning = true;
      findings.push({
        code: 'EXP_SOON',
        category: 'expiration',
        severity: 'warning',
        label: 'Polis tugash sanasi',
        expected: '> 30 kun qolgan',
        actual: `${diffDays} kun qoldi (${cert.expirationDate})`,
        detail: 'Polis 30 kun ichida tugaydi. Yangilangan sertifikat so‘rash tavsiya etiladi.',
      });
    } else {
      findings.push({
        code: 'EXP_VALID',
        category: 'expiration',
        severity: 'pass',
        label: 'Polis tugash sanasi',
        expected: 'Amaldagi polis',
        actual: `${cert.expirationDate} (${diffDays} kun qoldi)`,
        detail: 'Polis muddati amal qilmoqda.',
      });
    }
  }

  // 2. Numeric Coverage Limits
  const limitChecks: Array<{
    code: string;
    label: string;
    required: number;
    actual: number;
  }> = [
    {
      code: 'GL_OCCURRENCE',
      label: 'Umumiy javobgarlik (har bir holat)',
      required: req.minGlOccurrence,
      actual: cert.glEachOccurrence,
    },
    {
      code: 'GL_AGGREGATE',
      label: 'Umumiy javobgarlik (yillik jami)',
      required: req.minGlAggregate,
      actual: cert.glAggregate,
    },
    {
      code: 'AUTO_LIMIT',
      label: 'Avtotransport javobgarligi (CSL)',
      required: req.minAutoLimit,
      actual: cert.autoLimit,
    },
    {
      code: 'WC_LIMIT',
      label: 'Ishchilar sug‘urtasi (WC)',
      required: req.minWcLimit,
      actual: cert.wcLimit,
    },
  ];

  if (req.minUmbrellaLimit > 0) {
    limitChecks.push({
      code: 'UMBRELLA_LIMIT',
      label: 'Qo‘shimcha / Umbrella limiti',
      required: req.minUmbrellaLimit,
      actual: cert.umbrellaLimit,
    });
  }

  for (const check of limitChecks) {
    if (check.required <= 0) continue;
    if (check.actual < check.required) {
      hasFail = true;
      findings.push({
        code: check.code,
        category: 'limit',
        severity: 'fail',
        label: check.label,
        expected: currencyFmt(check.required),
        actual: currencyFmt(check.actual),
        detail: `Qoplama limiti ${currencyFmt(check.required - check.actual)} ga yetmayapti.`,
      });
    } else {
      findings.push({
        code: check.code,
        category: 'limit',
        severity: 'pass',
        label: check.label,
        expected: currencyFmt(check.required),
        actual: currencyFmt(check.actual),
        detail: 'Loyiha minimal limit talabiga to‘liq mos keladi.',
      });
    }
  }

  // 3. Endorsements (ACORD 25 blind spot)
  const endorsementChecks: Array<{
    code: string;
    label: string;
    required: boolean;
    present: boolean;
    failDetail: string;
  }> = [
    {
      code: 'END_AI',
      label: 'Qo‘shimcha sug‘urtalangan (CG 20 10 / CG 20 37)',
      required: req.requireAdditionalInsured,
      present: cert.hasAdditionalInsured,
      failDetail:
        'Additional Insured bandi yoki ilova qilingan CG 20 10 / CG 20 37 qo‘shimcha sharti tasdiqlanmadi.',
    },
    {
      code: 'END_PNC',
      label: 'Birlamchi va hissador bo‘lmagan (Primary & Non-Contributory)',
      required: req.requirePrimaryNonContributory,
      present: cert.hasPrimaryNonContributory,
      failDetail:
        'Subpudratchi polisi birinchi navbatda javob berishini tasdiqlovchi Primary & Non-Contributory bandi yo‘q.',
    },
    {
      code: 'END_WOS',
      label: 'Subrogatsiyadan voz kechish (Waiver of Subrogation)',
      required: req.requireWaiverSubrogation,
      present: cert.hasWaiverSubrogation,
      failDetail:
        'Buyurtmachi va bosh pudratchi foydasiga Waiver of Subrogation sharti tasdiqlanmadi.',
    },
  ];

  for (const end of endorsementChecks) {
    if (!end.required) continue;
    if (!end.present) {
      hasFail = true;
      findings.push({
        code: end.code,
        category: 'endorsement',
        severity: 'fail',
        label: end.label,
        expected: 'Majburiy shart mavjud bo‘lishi kerak',
        actual: 'Tasdiqlanmadi',
        detail: end.failDetail,
      });
    } else {
      findings.push({
        code: end.code,
        category: 'endorsement',
        severity: 'pass',
        label: end.label,
        expected: 'Majburiy shart mavjud bo‘lishi kerak',
        actual: 'Tasdiqlandi',
        detail: 'Sertifikat yoki qo‘shimcha ilovada shart tasdiqlandi.',
      });
    }
  }

  const isExpired = findings.some((f) => f.code === 'EXP_EXPIRED');
  let complianceStatus: EvaluatedAudit['complianceStatus'] = 'compliant';
  if (isExpired) {
    complianceStatus = 'expired';
  } else if (hasFail) {
    complianceStatus = 'gap_detected';
  } else if (hasWarning) {
    complianceStatus = 'expiring_soon';
  }

  const gapCount = findings.filter((f) => f.severity === 'fail').length;
  return { complianceStatus, findings, gapCount };
}

export async function extractCertificateWithGemini(input: {
  certificateText?: string;
  fileBase64?: string;
  mimeType?: string;
  fileName?: string;
}): Promise<ExtractedCertificateData> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'Serverda GEMINI_API_KEY sozlanmagan. Jonli hujjat auditini ishga tushirish uchun Secrets bo‘limida haqiqiy kalit kiriting.',
    );
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const systemInstruction = [
    'You are a commercial construction insurance underwriter and ACORD 25 certificate auditor.',
    'Extract exact policy limits (in whole US dollars as integers), policy dates (YYYY-MM-DD), insurer name, policy number, and endorsement indicators.',
    'Be conservative on endorsements: mark hasAdditionalInsured true only if Additional Insured (or CG 20 10 / CG 20 37 / CG 20 33) is explicitly checked or stated in Description of Operations / attached endorsements.',
    'Mark hasPrimaryNonContributory true only if Primary and Non-Contributory (or CG 20 01) is explicitly stated.',
    'Mark hasWaiverSubrogation true only if Waiver of Subrogation (or SUBR WVD checked / CG 24 04) is explicitly stated.',
    'If a field is missing or zero, return 0 for numbers, empty string for text, or false for booleans.',
    'Write aiSummary in natural Uzbek (Latin alphabet), 1-2 concise sentences summarizing key coverage limits and missing or present endorsements.',
  ].join(' ');

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

  if (input.fileBase64 && input.mimeType) {
    parts.push({
      inlineData: {
        mimeType: input.mimeType,
        data: input.fileBase64,
      },
    });
  }

  const textPrompt = input.certificateText?.trim()
    ? `Audit the following Certificate of Insurance / ACORD 25 document and extract all fields:\n\n${input.certificateText.trim()}`
    : `Audit the attached Certificate of Insurance (${input.fileName || 'uploaded document'}) and extract all coverage limits, dates, and endorsement statuses.`;

  parts.push({ text: textPrompt });

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: { parts },
    config: {
      systemInstruction,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          insurerName: { type: Type.STRING },
          policyNumber: { type: Type.STRING },
          effectiveDate: { type: Type.STRING },
          expirationDate: { type: Type.STRING },
          glEachOccurrence: { type: Type.INTEGER },
          glAggregate: { type: Type.INTEGER },
          autoLimit: { type: Type.INTEGER },
          wcLimit: { type: Type.INTEGER },
          umbrellaLimit: { type: Type.INTEGER },
          hasAdditionalInsured: { type: Type.BOOLEAN },
          hasPrimaryNonContributory: { type: Type.BOOLEAN },
          hasWaiverSubrogation: { type: Type.BOOLEAN },
          aiSummary: { type: Type.STRING },
        },
        required: [
          'insurerName',
          'policyNumber',
          'effectiveDate',
          'expirationDate',
          'glEachOccurrence',
          'glAggregate',
          'autoLimit',
          'wcLimit',
          'umbrellaLimit',
          'hasAdditionalInsured',
          'hasPrimaryNonContributory',
          'hasWaiverSubrogation',
          'aiSummary',
        ],
      },
    },
  });

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Gemini sertifikatni tahlil qilishda bo‘sh javob qaytardi.');
  }

  const parsed = JSON.parse(rawText) as Partial<ExtractedCertificateData>;
  return {
    insurerName: String(parsed.insurerName || 'Noma’lum sug‘urtalovchi'),
    policyNumber: String(parsed.policyNumber || 'Ko‘rsatilmagan'),
    effectiveDate: String(parsed.effectiveDate || ''),
    expirationDate: String(parsed.expirationDate || ''),
    glEachOccurrence: Math.max(0, Math.round(Number(parsed.glEachOccurrence) || 0)),
    glAggregate: Math.max(0, Math.round(Number(parsed.glAggregate) || 0)),
    autoLimit: Math.max(0, Math.round(Number(parsed.autoLimit) || 0)),
    wcLimit: Math.max(0, Math.round(Number(parsed.wcLimit) || 0)),
    umbrellaLimit: Math.max(0, Math.round(Number(parsed.umbrellaLimit) || 0)),
    hasAdditionalInsured: Boolean(parsed.hasAdditionalInsured),
    hasPrimaryNonContributory: Boolean(parsed.hasPrimaryNonContributory),
    hasWaiverSubrogation: Boolean(parsed.hasWaiverSubrogation),
    aiSummary: String(parsed.aiSummary || 'Sertifikat tahlil qilindi.'),
  };
}
