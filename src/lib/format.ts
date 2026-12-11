import type { ComplianceStatus } from '../types';

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatShortCurrency(amount: number): string {
  if (amount <= 0) return '$0';
  if (amount >= 1_000_000) {
    const m = amount / 1_000_000;
    return `$${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  if (amount >= 1_000) {
    return `$${Math.round(amount / 1_000)}k`;
  }
  return `$${amount}`;
}

export function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  const parsed = new Date(iso.includes('T') ? iso : `${iso}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export const STATUS_META: Record<
  ComplianceStatus,
  { label: string; textClass: string; borderClass: string; bgClass: string }
> = {
  compliant: {
    label: 'Talabga mos',
    textClass: 'text-[#15803D]',
    borderClass: 'border-[#15803D]/25',
    bgClass: 'bg-[#15803D]/8',
  },
  expiring_soon: {
    label: '30 kunda tugaydi',
    textClass: 'text-[#B45309]',
    borderClass: 'border-[#B45309]/25',
    bgClass: 'bg-[#B45309]/8',
  },
  gap_detected: {
    label: 'Kamchilik aniqlandi',
    textClass: 'text-[#B91C1C]',
    borderClass: 'border-[#B91C1C]/25',
    bgClass: 'bg-[#B91C1C]/8',
  },
  expired: {
    label: 'Muddati tugagan',
    textClass: 'text-[#B91C1C]',
    borderClass: 'border-[#B91C1C]/30',
    bgClass: 'bg-[#B91C1C]/10',
  },
  pending: {
    label: 'COI kutilmoqda',
    textClass: 'text-[#5C5850]',
    borderClass: 'border-[#DDD7CA]',
    bgClass: 'bg-[#EDE9DF]',
  },
};

export const SAMPLE_ACORD_TEXT = `ACORD 25 CERTIFICATE OF LIABILITY INSURANCE
PRODUCER: Pacific Northwest Commercial Risk LLC
INSURED: Cascade Mechanical & HVAC Inc.
INSURER A: Travelers Indemnity Co. (NAIC #25658)

COMMERCIAL GENERAL LIABILITY:
POLICY NUMBER: TRV-GL-9084112
EFFECTIVE DATE: 2026-06-01
EXPIRATION DATE: 2027-06-01
EACH OCCURRENCE: $1,000,000
GENERAL AGGREGATE: $2,000,000
ADDL INSD: Y   SUBR WVD: N

AUTOMOBILE LIABILITY:
ANY AUTO COMBINED SINGLE LIMIT: $1,000,000

EXCESS / UMBRELLA LIABILITY:
EACH OCCURRENCE: $2,000,000

WORKERS COMPENSATION AND EMPLOYERS' LIABILITY:
E.L. EACH ACCIDENT: $1,000,000

DESCRIPTION OF OPERATIONS:
Certificate Holder is named as Additional Insured per attached ISO Form CG 20 10 and CG 20 37 for ongoing and completed operations. Coverage is Primary and Non-Contributory per CG 20 01. Waiver of Subrogation is NOT included on this certificate.`;
