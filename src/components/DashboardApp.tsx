import React, { useMemo, useState } from 'react';
import {
  Building2,
  ClipboardCheck,
  CreditCard,
  Download,
  ExternalLink,
  FolderKanban,
  LogOut,
  Mail,
  Menu,
  Plus,
  Search,
  Settings,
  ShieldAlert,
  Trash2,
  Users,
  X,
  Copy,
  Check,
  FileSearch,
} from 'lucide-react';
import type {
  AssignmentRecord,
  ComplianceStatus,
  WorkspacePayload,
} from '../types';
import { authFetch } from '../lib/firebase';
import {
  formatCurrency,
  formatDateShort,
  formatShortCurrency,
  STATUS_META,
} from '../lib/format';
import { ScriptSwitcher, useUzbekScript } from '../lib/uzbek';
import { AuditModal } from './AuditModal';
import { BillingView } from './BillingView';
import { SettingsView } from './SettingsView';
import { AdminView } from './AdminView';

interface DashboardAppProps {
  workspace: WorkspacePayload;
  onRefresh: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onOpenPublicPortal: (token: string) => void;
  onBackToSite: () => void;
}

type NavTab = 'ledger' | 'projects' | 'vendors' | 'chases' | 'billing' | 'settings' | 'admin';

const PLAN_TIER_LABELS: Record<string, string> = {
  starter: "Boshlang'ich",
  growth: "O'sish",
  portfolio: 'Portfel',
};

export const DashboardApp: React.FC<DashboardAppProps> = ({
  workspace,
  onRefresh,
  onSignOut,
  onOpenPublicPortal,
  onBackToSite,
}) => {
  const { t } = useUzbekScript();
  const [activeTab, setActiveTab] = useState<NavTab>('ledger');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Ledger filtering
  const [searchQuery, setSearchQuery] = useState('');
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ComplianceStatus>('all');

  // Active modals & drawers
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<number | null>(null);
  const [auditTarget, setAuditTarget] = useState<AssignmentRecord | null>(null);
  const [chaseTarget, setChaseTarget] = useState<AssignmentRecord | null>(null);
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [showVendorModal, setShowVendorModal] = useState(false);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // New Project form state
  const [projName, setProjName] = useState('');
  const [projLocation, setProjLocation] = useState('');
  const [projGlOcc, setProjGlOcc] = useState(workspace.organization.defaultGlOccurrence);
  const [projGlAgg, setProjGlAgg] = useState(workspace.organization.defaultGlAggregate);
  const [projAuto, setProjAuto] = useState(workspace.organization.defaultAutoLimit);
  const [projWc, setProjWc] = useState(workspace.organization.defaultWcLimit);
  const [projUmbrella, setProjUmbrella] = useState(1000000);
  const [projReqAi, setProjReqAi] = useState(workspace.organization.requireAdditionalInsured);
  const [projReqPnc, setProjReqPnc] = useState(workspace.organization.requirePrimaryNonContributory);
  const [projReqWos, setProjReqWos] = useState(workspace.organization.requireWaiverSubrogation);
  const [creatingProject, setCreatingProject] = useState(false);

  // New Vendor form state
  const [vendCompany, setVendCompany] = useState('');
  const [vendTrade, setVendTrade] = useState('Elektromontaj');
  const [vendContactName, setVendContactName] = useState('');
  const [vendContactEmail, setVendContactEmail] = useState('');
  const [vendPhone, setVendPhone] = useState('');
  const [vendProjectId, setVendProjectId] = useState<number | ''>(
    workspace.projects[0]?.id ?? '',
  );
  const [creatingVendor, setCreatingVendor] = useState(false);

  // Chase form state
  const [chaseRecipient, setChaseRecipient] = useState('');
  const [chaseSubject, setChaseSubject] = useState('');
  const [chaseBody, setChaseBody] = useState('');
  const [sendingChase, setSendingChase] = useState(false);

  const selectedAssignment = useMemo(
    () => workspace.assignments.find((a) => a.id === selectedAssignmentId) ?? null,
    [workspace.assignments, selectedAssignmentId],
  );

  const stats = useMemo(() => {
    const total = workspace.assignments.length;
    const compliant = workspace.assignments.filter((a) => a.complianceStatus === 'compliant').length;
    const gaps = workspace.assignments.filter(
      (a) => a.complianceStatus === 'gap_detected' || a.complianceStatus === 'expired',
    ).length;
    const expiring = workspace.assignments.filter(
      (a) => a.complianceStatus === 'expiring_soon',
    ).length;
    return { total, compliant, gaps, expiring };
  }, [workspace.assignments]);

  const filteredAssignments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return workspace.assignments.filter((a) => {
      if (projectFilter !== 'all' && String(a.projectId) !== projectFilter) return false;
      if (statusFilter !== 'all' && a.complianceStatus !== statusFilter) return false;
      if (
        q &&
        !a.vendorCompanyName.toLowerCase().includes(q) &&
        !a.vendorTradeCategory.toLowerCase().includes(q) &&
        !a.projectName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [workspace.assignments, searchQuery, projectFilter, statusFilter]);

  const showToast = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => setToast(null), 5000);
  };

  const handleCopyPortalLink = async (token: string) => {
    const url = `${window.location.origin}/submit/${token}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedToken(token);
      window.setTimeout(() => setCopiedToken(null), 2000);
    } catch {
      showToast('ok', `Subpudratchi havolasi: ${url}`);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      t('Subpudratchi'),
      t("Yo'nalish"),
      t('Loyiha'),
      t('Holat'),
      t("Sug'urtachi"),
      t('Polis raqami'),
      t('Tugash sanasi'),
      t('GL har bir hodisa'),
      t("Qo'shimcha sug'urtalanuvchi"),
      t('Birlamchi va ulushsiz'),
      t('Subrogatsiyadan voz kechish'),
    ];
    const rows = filteredAssignments.map((a) => {
      const c = a.latestCertificate;
      return [
        a.vendorCompanyName,
        a.vendorTradeCategory,
        a.projectName,
        t(STATUS_META[a.complianceStatus].label),
        c?.insurerName ?? '',
        c?.policyNumber ?? '',
        c?.expirationDate ?? '',
        c ? String(c.glEachOccurrence) : '',
        c ? (c.hasAdditionalInsured ? t('Ha') : t("Yo'q")) : '',
        c ? (c.hasPrimaryNonContributory ? t('Ha') : t("Yo'q")) : '',
        c ? (c.hasWaiverSubrogation ? t('Ha') : t("Yo'q")) : '',
      ]
        .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
        .join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `clearcert-muvofiqlik-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingProject(true);
    try {
      const res = await authFetch('/api/projects', {
        method: 'POST',
        body: JSON.stringify({
          name: projName.trim(),
          location: projLocation.trim(),
          minGlOccurrence: Number(projGlOcc) || 0,
          minGlAggregate: Number(projGlAgg) || 0,
          minAutoLimit: Number(projAuto) || 0,
          minWcLimit: Number(projWc) || 0,
          minUmbrellaLimit: Number(projUmbrella) || 0,
          requireAdditionalInsured: projReqAi,
          requirePrimaryNonContributory: projReqPnc,
          requireWaiverSubrogation: projReqWos,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Loyihani yaratib bo'lmadi");
      await onRefresh();
      setShowProjectModal(false);
      setProjName('');
      setProjLocation('');
      showToast('ok', `"${data.project.name}" loyihasi yaratildi.`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Loyiha yaratishda xatolik');
    } finally {
      setCreatingProject(false);
    }
  };

  const handleDeleteProject = async (id: number) => {
    try {
      const res = await authFetch(`/api/projects/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Loyihani o'chirib bo'lmadi");
      await onRefresh();
      showToast('ok', "Loyiha o'chirildi.");
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : "O'chirishda xatolik");
    }
  };

  const handleCreateVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingVendor(true);
    try {
      const res = await authFetch('/api/vendors', {
        method: 'POST',
        body: JSON.stringify({
          companyName: vendCompany.trim(),
          tradeCategory: vendTrade.trim(),
          contactName: vendContactName.trim(),
          contactEmail: vendContactEmail.trim(),
          phone: vendPhone.trim(),
          projectId: vendProjectId ? Number(vendProjectId) : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Subpudratchini qo'shib bo'lmadi");
      await onRefresh();
      setShowVendorModal(false);
      setVendCompany('');
      setVendContactName('');
      setVendContactEmail('');
      setVendPhone('');
      showToast('ok', `"${data.vendor.companyName}" subpudratchisi qo'shildi.`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : "Subpudratchi qo'shishda xatolik");
    } finally {
      setCreatingVendor(false);
    }
  };

  const handleDeleteVendor = async (id: number) => {
    try {
      const res = await authFetch(`/api/vendors/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Subpudratchini o'chirib bo'lmadi");
      await onRefresh();
      showToast('ok', "Subpudratchi o'chirildi.");
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : "O'chirishda xatolik");
    }
  };

  const handleAssignToProject = async (vendorId: number, projectId: number) => {
    try {
      const res = await authFetch('/api/assignments', {
        method: 'POST',
        body: JSON.stringify({ vendorId, projectId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Loyihaga biriktirib bo'lmadi");
      await onRefresh();
      showToast('ok', 'Subpudratchi loyihaga biriktirildi.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Biriktirishda xatolik');
    }
  };

  const openChaseComposer = (a: AssignmentRecord) => {
    const failedItems = a.latestCertificate?.findings.filter((f) => f.severity !== 'pass') ?? [];
    const bulletText =
      failedItems.length > 0
        ? failedItems
            .map(
              (f) =>
                `- ${t(f.label)}: ${t(f.detail)} (${t('Talab')}: ${t(f.expected)}, ${t('Topildi')}: ${t(f.actual)})`,
            )
            .join('\n')
        : t(
            "- Iltimos, loyiha sug'urta mezonlari va bandlariga javob beradigan amaldagi ACORD 25 sertifikatini yuklang.",
          );

    const portalUrl = `${window.location.origin}/submit/${a.uploadToken}`;
    setChaseTarget(a);
    setChaseRecipient(a.vendorContactEmail);
    setChaseSubject(t(`Harakat talab etiladi: ${a.projectName} uchun COI yangilanishi`));
    setChaseBody(
      `${t('Assalomu alaykum')}, ${a.vendorContactName || a.vendorCompanyName},\n\n${t(
        `${a.projectName} obyektida ish boshlashdan oldin muvofiqlik tekshiruvida sug'urta brokeringiz tomonidan tuzatilishi lozim bo'lgan quyidagi kamchiliklar aniqlandi:`,
      )}\n\n${bulletText}\n\n${t(
        "Iltimos, yangilangan sertifikatni quyidagi himoyalangan havola orqali yuklang (tizimga kirish talab etilmaydi):",
      )}\n${portalUrl}\n\n${t('Hurmat bilan')},\n${workspace.organization.name}`,
    );
  };

  const handleSendChase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chaseTarget) return;
    setSendingChase(true);
    try {
      const res = await authFetch(`/api/assignments/${chaseTarget.id}/chase`, {
        method: 'POST',
        body: JSON.stringify({
          recipientEmail: chaseRecipient.trim(),
          subject: chaseSubject.trim(),
          messageBody: chaseBody.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Xabarnomani qayd etib bo'lmadi");
      await onRefresh();
      setChaseTarget(null);
      showToast('ok', `${chaseRecipient} manziliga kamchilik xabarnomasi qayd etildi.`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Xabarnoma yuborishda xatolik');
    } finally {
      setSendingChase(false);
    }
  };

  const navItems: Array<{ id: NavTab; label: string; icon: React.ReactNode }> = [
    { id: 'ledger', label: t('Muvofiqlik reyestri'), icon: <ClipboardCheck className="h-4 w-4" /> },
    { id: 'projects', label: t('Loyihalar va mezonlar'), icon: <FolderKanban className="h-4 w-4" /> },
    { id: 'vendors', label: t('Subpudratchilar'), icon: <Users className="h-4 w-4" /> },
    { id: 'chases', label: t('Xabarnomalar tarixi'), icon: <Mail className="h-4 w-4" /> },
    { id: 'billing', label: t("Tarif va to'lov"), icon: <CreditCard className="h-4 w-4" /> },
    { id: 'settings', label: t('Sozlamalar'), icon: <Settings className="h-4 w-4" /> },
  ];

  if (workspace.user.role === 'admin') {
    navItems.push({
      id: 'admin',
      label: t('Admin boshqaruvi'),
      icon: <ShieldAlert className="h-4 w-4" />,
    });
  }

  const activeNavLabel = navItems.find((n) => n.id === activeTab)?.label ?? t('Ishchi maydon');
  const currentPlanKey = workspace.subscription?.planTier ?? 'starter';
  const currentPlanLabel = PLAN_TIER_LABELS[currentPlanKey] ?? currentPlanKey;

  return (
    <div className="min-h-screen bg-[#F6F4EF] text-[#1C1B18] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-[#DDD7CA] lg:bg-white">
        <div className="flex items-center justify-between gap-2 border-b border-[#DDD7CA] px-5 py-4">
          <button
            type="button"
            onClick={onBackToSite}
            className="font-display text-lg font-bold tracking-tight text-[#1C1B18] cursor-pointer"
          >
            ClearCert
          </button>
          <ScriptSwitcher compact />
        </div>

        <div className="px-4 py-4 border-b border-[#DDD7CA]">
          <div className="text-xs text-[#5C5850]">{t('Ishchi maydon')}</div>
          <div className="mt-0.5 truncate font-display text-sm font-semibold text-[#1C1B18]">
            {workspace.organization.name}
          </div>
          <div className="mt-1 font-mono text-[11px] text-[#5C5850] tabular-nums">
            {workspace.vendors.length} / {workspace.subscription?.vendorLimit ?? 25}{' '}
            {t('pudratchi')} · <span>{t(currentPlanLabel)}</span>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                activeTab === item.id
                  ? 'bg-[#1F4E5F] text-white'
                  : 'text-[#5C5850] hover:bg-[#F6F4EF] hover:text-[#1C1B18]'
              }`}
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="border-t border-[#DDD7CA] p-4">
          <div className="truncate text-xs font-medium text-[#1C1B18]">
            {workspace.user.fullName || workspace.user.email}
          </div>
          <div className="truncate text-[11px] text-[#5C5850]">{workspace.user.email}</div>
          <button
            type="button"
            onClick={onSignOut}
            className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-md border border-[#DDD7CA] px-3 py-1.5 text-xs font-medium text-[#5C5850] hover:bg-[#F6F4EF] hover:text-[#1C1B18] cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            {t('Chiqish')}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#1C1B18]/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-64 flex-col bg-white border-r border-[#DDD7CA]">
            <div className="flex items-center justify-between border-b border-[#DDD7CA] px-5 py-4">
              <span className="font-display text-lg font-bold">ClearCert</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1 text-[#5C5850]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="border-b border-[#DDD7CA] px-4 py-3">
              <ScriptSwitcher compact />
            </div>
            <nav className="flex-1 space-y-1 px-3 py-4">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium ${
                    activeTab === item.id
                      ? 'bg-[#1F4E5F] text-white'
                      : 'text-[#5C5850] hover:bg-[#F6F4EF]'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
            <div className="border-t border-[#DDD7CA] p-4">
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-[#DDD7CA] px-3 py-2 text-xs font-medium text-[#5C5850]"
              >
                <LogOut className="h-3.5 w-3.5" />
                {t('Chiqish')}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 border-b border-[#DDD7CA] bg-white px-4 py-3.5 sm:px-8">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label={t('Menyuni ochish')}
                className="rounded-md p-1.5 text-[#5C5850] hover:bg-[#F6F4EF] lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="truncate text-sm">
                <span className="text-[#5C5850]">{workspace.organization.name}</span>
                <span className="mx-2 text-[#DDD7CA]">/</span>
                <span className="font-semibold text-[#1C1B18]">{activeNavLabel}</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <div className="lg:hidden">
                <ScriptSwitcher compact />
              </div>
              <button
                type="button"
                onClick={() => setShowVendorModal(true)}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#1F4E5F] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#173B48] whitespace-nowrap cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                {t("Subpudratchi qo'shish")}
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1280px] w-full mx-auto space-y-6">
          {toast && (
            <div
              className={`rounded-md border px-4 py-3 text-sm ${
                toast.type === 'ok'
                  ? 'border-[#15803D]/30 bg-white text-[#15803D]'
                  : 'border-[#B91C1C]/30 bg-white text-[#B91C1C]'
              }`}
            >
              {t(toast.text)}
            </div>
          )}

          {/* TAB 1: COMPLIANCE LEDGER */}
          {activeTab === 'ledger' && (
            <>
              {/* 4-column KPI strip */}
              <div className="grid grid-cols-2 divide-y divide-[#DDD7CA] rounded-lg border border-[#DDD7CA] bg-white lg:grid-cols-4 lg:divide-x lg:divide-y-0">
                <div className="p-5">
                  <div className="text-xs text-[#5C5850]">{t('Faol biriktirmalar')}</div>
                  <div className="mt-1 font-mono text-2xl font-bold text-[#1C1B18] tabular-nums">
                    {stats.total}
                  </div>
                </div>
                <div className="p-5">
                  <div className="text-xs text-[#5C5850]">{t('Obyektga ruxsat berilgan')}</div>
                  <div className="mt-1 font-mono text-2xl font-bold text-[#15803D] tabular-nums">
                    {stats.compliant}
                  </div>
                </div>
                <div className="p-5">
                  <div className="text-xs text-[#5C5850]">{t('Shart yoki limit kamchiliklari')}</div>
                  <div className="mt-1 font-mono text-2xl font-bold text-[#B91C1C] tabular-nums">
                    {stats.gaps}
                  </div>
                </div>
                <div className="p-5">
                  <div className="text-xs text-[#5C5850]">{t('30 kun ichida tugaydi')}</div>
                  <div className="mt-1 font-mono text-2xl font-bold text-[#B45309] tabular-nums">
                    {stats.expiring}
                  </div>
                </div>
              </div>

              {/* Filter Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5 flex-1">
                  <div className="relative min-w-[220px] flex-1 max-w-xs">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#5C5850]" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t("Pudratchi, yo'nalish, loyiha qidirish...")}
                      className="w-full rounded-md border border-[#DDD7CA] bg-white py-2 pl-9 pr-3 text-xs text-[#1C1B18] focus:border-[#1F4E5F] focus:outline-none"
                    />
                  </div>

                  <select
                    value={projectFilter}
                    onChange={(e) => setProjectFilter(e.target.value)}
                    className="rounded-md border border-[#DDD7CA] bg-white px-3 py-2 text-xs text-[#1C1B18] focus:border-[#1F4E5F] focus:outline-none"
                  >
                    <option value="all">{t('Barcha loyihalar')}</option>
                    {workspace.projects.map((p) => (
                      <option key={p.id} value={String(p.id)}>
                        {p.name}
                      </option>
                    ))}
                  </select>

                  <div className="flex flex-wrap items-center gap-1 rounded-md border border-[#DDD7CA] bg-white p-1">
                    {(
                      [
                        ['all', 'Barchasi'],
                        ['gap_detected', 'Kamchiliklar'],
                        ['expiring_soon', 'Muddati yaqin'],
                        ['compliant', 'Talabga mos'],
                        ['pending', 'Kutilmoqda'],
                      ] as const
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setStatusFilter(val)}
                        className={`rounded px-2.5 py-1 text-xs font-medium cursor-pointer whitespace-nowrap ${
                          statusFilter === val
                            ? 'bg-[#1F4E5F] text-white'
                            : 'text-[#5C5850] hover:text-[#1C1B18]'
                        }`}
                      >
                        {t(label)}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#DDD7CA] bg-white px-3.5 py-2 text-xs font-medium text-[#1C1B18] hover:bg-[#EDE9DF] whitespace-nowrap cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  {t('CSV eksport')}
                </button>
              </div>

              {/* Compliance Data Grid + Inspection Panel */}
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                <div
                  className={`overflow-hidden rounded-lg border border-[#DDD7CA] bg-white ${
                    selectedAssignment ? 'xl:col-span-7' : 'xl:col-span-12'
                  }`}
                >
                  {filteredAssignments.length === 0 ? (
                    <div className="p-10 text-center">
                      <Building2 className="mx-auto h-7 w-7 text-[#5C5850]" />
                      <h3 className="mt-3 font-display text-sm font-semibold text-[#1C1B18]">
                        {t('Mos keluvchi subpudratchilar topilmadi')}
                      </h3>
                      <p className="mt-1 text-xs text-[#5C5850]">
                        {t(
                          "Filtrlarni o'zgartiring yoki COI auditini boshlash uchun yangi subpudratchi qo'shing.",
                        )}
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowVendorModal(true)}
                        className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-[#1F4E5F] px-4 py-2 text-xs font-medium text-white cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {t("Subpudratchi qo'shish")}
                      </button>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-[#DDD7CA] bg-[#F6F4EF] text-[#5C5850]">
                          <tr>
                            <th className="px-4 py-3 font-medium">{t('Subpudratchi')}</th>
                            <th className="px-4 py-3 font-medium">{t('Loyiha')}</th>
                            <th className="px-4 py-3 font-medium">{t('Tugash sanasi')}</th>
                            <th className="px-4 py-3 font-medium text-right">{t('GL limit')}</th>
                            <th className="px-4 py-3 font-medium">{t('Holat')}</th>
                            <th className="px-4 py-3 font-medium text-right">{t('Amal')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#DDD7CA]">
                          {filteredAssignments.map((a) => {
                            const meta = STATUS_META[a.complianceStatus];
                            const isSelected = a.id === selectedAssignmentId;
                            return (
                              <tr
                                key={a.id}
                                onClick={() => setSelectedAssignmentId(a.id)}
                                className={`cursor-pointer transition-colors ${
                                  isSelected ? 'bg-[#1F4E5F]/6' : 'hover:bg-[#F6F4EF]/70'
                                }`}
                              >
                                <td className="px-4 py-3">
                                  <div className="font-medium text-[#1C1B18]">
                                    {a.vendorCompanyName}
                                  </div>
                                  <div className="text-[11px] text-[#5C5850]">
                                    {t(a.vendorTradeCategory)}
                                  </div>
                                </td>
                                <td className="px-4 py-3 text-[#5C5850]">{a.projectName}</td>
                                <td className="px-4 py-3 font-mono text-[#1C1B18] tabular-nums">
                                  {a.latestCertificate?.expirationDate
                                    ? formatDateShort(a.latestCertificate.expirationDate)
                                    : '—'}
                                </td>
                                <td className="px-4 py-3 text-right font-mono text-[#1C1B18] tabular-nums">
                                  {a.latestCertificate
                                    ? formatShortCurrency(a.latestCertificate.glEachOccurrence)
                                    : '—'}
                                </td>
                                <td className="px-4 py-3">
                                  <span className={`font-semibold whitespace-nowrap ${meta.textClass}`}>
                                    {t(meta.label)}
                                  </span>
                                </td>
                                <td
                                  className="px-4 py-3 text-right"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <button
                                    type="button"
                                    onClick={() => setAuditTarget(a)}
                                    className="rounded border border-[#DDD7CA] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1C1B18] hover:bg-[#EDE9DF] whitespace-nowrap cursor-pointer"
                                  >
                                    {t('COI auditi')}
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Inspection Detail Panel */}
                {selectedAssignment && (
                  <div className="xl:col-span-5 rounded-lg border border-[#DDD7CA] bg-white p-6 space-y-5 self-start">
                    <div className="flex items-start justify-between gap-4 border-b border-[#DDD7CA] pb-4">
                      <div>
                        <div className="text-xs text-[#5C5850]">
                          {selectedAssignment.projectName} ·{' '}
                          {t(selectedAssignment.vendorTradeCategory)}
                        </div>
                        <h3 className="mt-1 font-display text-lg font-bold text-[#1C1B18]">
                          {selectedAssignment.vendorCompanyName}
                        </h3>
                        <div
                          className={`mt-1 text-xs font-semibold ${
                            STATUS_META[selectedAssignment.complianceStatus].textClass
                          }`}
                        >
                          {t(STATUS_META[selectedAssignment.complianceStatus].label)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedAssignmentId(null)}
                        aria-label={t('Panelni yopish')}
                        className="rounded p-1 text-[#5C5850] hover:bg-[#F6F4EF] cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    {/* Primary Action Buttons */}
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setAuditTarget(selectedAssignment)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-[#1F4E5F] px-3 py-2 text-xs font-medium text-white hover:bg-[#173B48] whitespace-nowrap cursor-pointer"
                      >
                        <FileSearch className="h-3.5 w-3.5" />
                        {t('COI yuklash / tekshirish')}
                      </button>
                      <button
                        type="button"
                        onClick={() => openChaseComposer(selectedAssignment)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-[#DDD7CA] bg-white px-3 py-2 text-xs font-medium text-[#1C1B18] hover:bg-[#EDE9DF] whitespace-nowrap cursor-pointer"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        {t('Xabarnoma yuborish')}
                      </button>
                    </div>

                    {/* Vendor Direct Upload Portal Link */}
                    <div className="rounded-md border border-[#DDD7CA] bg-[#F6F4EF] p-3.5">
                      <div className="flex items-center justify-between text-xs font-medium text-[#1C1B18]">
                        <span>{t('Subpudratchi yuklash havolasi')}</span>
                        <button
                          type="button"
                          onClick={() => onOpenPublicPortal(selectedAssignment.uploadToken)}
                          className="inline-flex items-center gap-1 text-[#1F4E5F] hover:underline cursor-pointer"
                        >
                          {t("Portalni ko'rish")}
                          <ExternalLink className="h-3 w-3" />
                        </button>
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <code className="flex-1 truncate rounded border border-[#DDD7CA] bg-white px-2.5 py-1.5 font-mono text-[11px] text-[#5C5850]">
                          {window.location.origin}/submit/{selectedAssignment.uploadToken}
                        </code>
                        <button
                          type="button"
                          onClick={() => handleCopyPortalLink(selectedAssignment.uploadToken)}
                          className="inline-flex items-center gap-1 rounded border border-[#DDD7CA] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#1C1B18] hover:bg-[#EDE9DF] cursor-pointer"
                        >
                          {copiedToken === selectedAssignment.uploadToken ? (
                            <>
                              <Check className="h-3 w-3 text-[#15803D]" />
                              {t('Nusxalandi')}
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              {t('Nusxalash')}
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Certificate Summary & Findings */}
                    {selectedAssignment.latestCertificate ? (
                      <div className="space-y-4">
                        <div className="text-xs text-[#5C5850] space-y-1">
                          <div>
                            {t("Sug'urtachi:")}{' '}
                            <span className="font-medium text-[#1C1B18]">
                              {selectedAssignment.latestCertificate.insurerName}
                            </span>{' '}
                            · {t('Polis')}{' '}
                            <span className="font-mono text-[#1C1B18]">
                              {selectedAssignment.latestCertificate.policyNumber}
                            </span>
                          </div>
                          <p className="leading-relaxed text-[#1C1B18] pt-1">
                            {t(selectedAssignment.latestCertificate.aiSummary)}
                          </p>
                        </div>

                        <div className="space-y-2 border-t border-[#DDD7CA] pt-3">
                          <div className="text-xs font-semibold text-[#1C1B18]">
                            {t("Bandma-band tekshiruv natijalari")}
                          </div>
                          {selectedAssignment.latestCertificate.findings.map((f) => (
                            <div
                              key={f.code}
                              className="flex items-start justify-between gap-3 border-t border-[#DDD7CA]/70 pt-2 text-xs"
                            >
                              <div>
                                <div className="font-medium text-[#1C1B18]">{t(f.label)}</div>
                                <div className="text-[#5C5850]">{t(f.detail)}</div>
                                <div className="mt-0.5 font-mono text-[11px] text-[#5C5850] tabular-nums">
                                  {t('Talab')}: {t(f.expected)} · {t('Topildi')}: {t(f.actual)}
                                </div>
                              </div>
                              <span
                                className={`shrink-0 font-mono text-[11px] font-semibold ${
                                  f.severity === 'pass'
                                    ? 'text-[#15803D]'
                                    : f.severity === 'warning'
                                      ? 'text-[#B45309]'
                                      : 'text-[#B91C1C]'
                                }`}
                              >
                                {f.severity === 'pass'
                                  ? t('MOS')
                                  : f.severity === 'warning'
                                    ? t('OGOH')
                                    : t('XATO')}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-md border border-[#DDD7CA] bg-[#F6F4EF]/60 p-4 text-xs text-[#5C5850]">
                        {t('Hali COI yuklanmagan. Yuqoridagi subpudratchi havolasini ulashing yoki tekshiruv boshlash uchun')}{' '}
                        <strong>{t('COI yuklash / tekshirish')}</strong>{' '}
                        {t('tugmasini bosing.')}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}

          {/* TAB 2: PROJECTS & COVERAGE TEMPLATES */}
          {activeTab === 'projects' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#1C1B18]">
                    {t('Qurilish obyektlari va tijorat mulklari')}
                  </h2>
                  <p className="text-xs text-[#5C5850]">
                    {t('Har bir loyiha minimal polis limitlari va majburiy ISO bandlarini belgilaydi.')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowProjectModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#1F4E5F] px-4 py-2 text-xs font-medium text-white hover:bg-[#173B48] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t('Yangi loyiha')}
                </button>
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {workspace.projects.map((p) => {
                  const assignedCount = workspace.assignments.filter(
                    (a) => a.projectId === p.id,
                  ).length;
                  return (
                    <div
                      key={p.id}
                      className="rounded-lg border border-[#DDD7CA] bg-white p-6 space-y-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="font-display text-base font-bold text-[#1C1B18]">
                            {p.name}
                          </h3>
                          <div className="mt-0.5 text-xs text-[#5C5850]">
                            {p.location || t("Manzil ko'rsatilmagan")} · {assignedCount}{' '}
                            {t('ta biriktirilgan pudratchi')}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteProject(p.id)}
                          aria-label={t(`${p.name} loyihasini o'chirish`)}
                          className="rounded p-1.5 text-[#5C5850] hover:bg-[#B91C1C]/10 hover:text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 border-t border-[#DDD7CA] pt-4 text-xs">
                        <div>
                          <span className="text-[#5C5850]">{t('GL hodisa / jami:')} </span>
                          <span className="font-mono font-medium tabular-nums">
                            {formatShortCurrency(p.minGlOccurrence)} /{' '}
                            {formatShortCurrency(p.minGlAggregate)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#5C5850]">{t('Avto / Ishchilar:')} </span>
                          <span className="font-mono font-medium tabular-nums">
                            {formatShortCurrency(p.minAutoLimit)} /{' '}
                            {formatShortCurrency(p.minWcLimit)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#5C5850]">{t("Qo'shimcha umbrella:")} </span>
                          <span className="font-mono font-medium tabular-nums">
                            {p.minUmbrellaLimit > 0
                              ? formatShortCurrency(p.minUmbrellaLimit)
                              : t('Ixtiyoriy')}
                          </span>
                        </div>
                      </div>

                      <div className="border-t border-[#DDD7CA] pt-3 text-xs text-[#5C5850]">
                        {t('Majburiy bandlar:')}{' '}
                        <span className="text-[#1C1B18]">
                          {[
                            p.requireAdditionalInsured && t("Qo'shimcha sug'urtalanuvchi"),
                            p.requirePrimaryNonContributory && t('Birlamchi va ulushsiz'),
                            p.requireWaiverSubrogation && t('Subrogatsiyadan voz kechish'),
                          ]
                            .filter(Boolean)
                            .join(' · ') || t('Talab qilinmaydi')}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: SUBCONTRACTORS DIRECTORY */}
          {activeTab === 'vendors' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#1C1B18]">
                    {t("Subpudratchilar ro'yxati")}
                  </h2>
                  <p className="text-xs text-[#5C5850]">
                    {t(
                      `Tarif bo'yicha ${workspace.subscription?.vendorLimit ?? 25} ta o'rindan ${workspace.vendors.length} tasi band`,
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowVendorModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#1F4E5F] px-4 py-2 text-xs font-medium text-white hover:bg-[#173B48] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t("Subpudratchi qo'shish")}
                </button>
              </div>

              <div className="overflow-hidden rounded-lg border border-[#DDD7CA] bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#DDD7CA] bg-[#F6F4EF] text-[#5C5850]">
                      <tr>
                        <th className="px-4 py-3 font-medium">{t('Kompaniya')}</th>
                        <th className="px-4 py-3 font-medium">{t("Yo'nalish")}</th>
                        <th className="px-4 py-3 font-medium">{t('Aloqa')}</th>
                        <th className="px-4 py-3 font-medium">{t('Loyihaga biriktirish')}</th>
                        <th className="px-4 py-3 font-medium text-right">{t("O'chirish")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DDD7CA]">
                      {workspace.vendors.map((v) => (
                        <tr key={v.id} className="hover:bg-[#F6F4EF]/60">
                          <td className="px-4 py-3 font-medium text-[#1C1B18]">{v.companyName}</td>
                          <td className="px-4 py-3 text-[#5C5850]">{t(v.tradeCategory)}</td>
                          <td className="px-4 py-3 text-[#5C5850]">
                            <div>{v.contactName || t("Asosiy mas'ul")}</div>
                            <div className="text-[11px]">{v.contactEmail}</div>
                          </td>
                          <td className="px-4 py-3">
                            <select
                              defaultValue=""
                              onChange={(e) => {
                                if (e.target.value) {
                                  handleAssignToProject(v.id, Number(e.target.value));
                                  e.target.value = '';
                                }
                              }}
                              className="rounded border border-[#DDD7CA] bg-white px-2.5 py-1 text-xs focus:border-[#1F4E5F] focus:outline-none"
                            >
                              <option value="">{t('+ Loyiha biriktirish…')}</option>
                              {workspace.projects.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeleteVendor(v.id)}
                              aria-label={t(`${v.companyName} pudratchisini o'chirish`)}
                              className="rounded p-1.5 text-[#5C5850] hover:bg-[#B91C1C]/10 hover:text-[#B91C1C] cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: DEFICIENCY NOTICE HISTORY */}
          {activeTab === 'chases' && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#1C1B18]">
                  {t('Kamchilik xabarnomalari jurnali')}
                </h2>
                <p className="text-xs text-[#5C5850]">
                  {t('Subpudratchilar va brokerlarga yuborilgan talabnomalarning audit tarixi.')}
                </p>
              </div>

              {workspace.chaseLogs.length === 0 ? (
                <div className="rounded-lg border border-[#DDD7CA] bg-white p-8 text-center text-xs text-[#5C5850]">
                  {t('Hali xabarnomalar qayd etilmagan. Muvofiqlik reyestridan istalgan pudratchini ochib,')}{' '}
                  <strong>{t('Xabarnoma yuborish')}</strong>{' '}
                  {t('tugmasini bosing va broker uchun tayyor xat yarating.')}
                </div>
              ) : (
                <div className="space-y-3">
                  {workspace.chaseLogs.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-lg border border-[#DDD7CA] bg-white p-5 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-display text-sm font-semibold text-[#1C1B18]">
                          {log.subject}
                        </div>
                        <div className="font-mono text-xs text-[#5C5850] tabular-nums">
                          {formatDateShort(log.createdAt)}
                        </div>
                      </div>
                      <div className="text-xs text-[#5C5850]">
                        {t('Kimga:')}{' '}{log.recipientEmail}
                      </div>
                      <pre className="whitespace-pre-wrap rounded-md border border-[#DDD7CA] bg-[#F6F4EF] p-3 font-sans text-xs text-[#1C1B18]">
                        {log.messageBody}
                      </pre>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: BILLING */}
          {activeTab === 'billing' && (
            <BillingView
              subscription={workspace.subscription}
              activeVendorCount={workspace.vendors.length}
              onRefresh={onRefresh}
            />
          )}

          {/* TAB 6: SETTINGS */}
          {activeTab === 'settings' && (
            <SettingsView
              user={workspace.user}
              organization={workspace.organization}
              onRefresh={onRefresh}
            />
          )}

          {/* TAB 7: ADMIN */}
          {activeTab === 'admin' && workspace.user.role === 'admin' && <AdminView />}
        </main>
      </div>

      {/* COI Audit Modal */}
      {auditTarget && (
        <AuditModal
          title={t(`COI auditi · ${auditTarget.vendorCompanyName}`)}
          subtitle={`${auditTarget.projectName} · ${t('GL min')} ${formatCurrency(auditTarget.projectRequirements.minGlOccurrence)}`}
          onClose={() => setAuditTarget(null)}
          onSubmitAudit={async (payload) => {
            const res = await authFetch(`/api/assignments/${auditTarget.id}/audit`, {
              method: 'POST',
              body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Audit bajarilmadi');
            await onRefresh();
            setSelectedAssignmentId(auditTarget.id);
            showToast(
              'ok',
              `Audit yakunlandi: ${STATUS_META[data.evaluated.complianceStatus as ComplianceStatus].label}`,
            );
          }}
        />
      )}

      {/* Deficiency Notice Composer Modal */}
      {chaseTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1B18]/45 p-4">
          <form
            onSubmit={handleSendChase}
            className="w-full max-w-xl rounded-lg border border-[#DDD7CA] bg-white p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#DDD7CA] pb-3">
              <h3 className="font-display text-base font-bold text-[#1C1B18]">
                {t('Broker uchun kamchilik xabarnomasi')}
              </h3>
              <button
                type="button"
                onClick={() => setChaseTarget(null)}
                className="p-1 text-[#5C5850] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5C5850]">
                {t('Qabul qiluvchi elektron pochtasi')}
              </label>
              <input
                type="email"
                required
                value={chaseRecipient}
                onChange={(e) => setChaseRecipient(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#DDD7CA] px-3 py-2 text-sm focus:border-[#1F4E5F] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5C5850]">{t('Mavzu')}</label>
              <input
                type="text"
                required
                value={chaseSubject}
                onChange={(e) => setChaseSubject(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#DDD7CA] px-3 py-2 text-sm focus:border-[#1F4E5F] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5C5850]">
                {t('Bandma-band kamchiliklar matni')}
              </label>
              <textarea
                rows={8}
                required
                value={chaseBody}
                onChange={(e) => setChaseBody(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#DDD7CA] p-3 text-xs focus:border-[#1F4E5F] focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setChaseTarget(null)}
                className="rounded-md border border-[#DDD7CA] px-4 py-2 text-xs font-medium text-[#5C5850] cursor-pointer"
              >
                {t('Bekor qilish')}
              </button>
              <button
                type="submit"
                disabled={sendingChase}
                className="rounded-md bg-[#1F4E5F] px-5 py-2 text-xs font-medium text-white hover:bg-[#173B48] disabled:opacity-60 cursor-pointer"
              >
                {sendingChase ? t('Qayd etilmoqda…') : t('Xabarnomani qayd etish va yuborish')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* New Project Modal */}
      {showProjectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1B18]/45 p-4">
          <form
            onSubmit={handleCreateProject}
            className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-lg border border-[#DDD7CA] bg-white p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#DDD7CA] pb-3">
              <h3 className="font-display text-base font-bold text-[#1C1B18]">
                {t('Yangi loyiha va polis shablonini yaratish')}
              </h3>
              <button
                type="button"
                onClick={() => setShowProjectModal(false)}
                className="p-1 text-[#5C5850] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#5C5850]">
                  {t('Loyiha nomi')}
                </label>
                <input
                  type="text"
                  required
                  value={projName}
                  onChange={(e) => setProjName(e.target.value)}
                  placeholder={t('Toshkent Markaziy Majmuasi')}
                  className="mt-1 w-full rounded-md border border-[#DDD7CA] px-3 py-2 text-sm focus:border-[#1F4E5F] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5C5850]">
                  {t('Joylashuv')}
                </label>
                <input
                  type="text"
                  value={projLocation}
                  onChange={(e) => setProjLocation(e.target.value)}
                  placeholder={t("Toshkent sh., Yunusobod")}
                  className="mt-1 w-full rounded-md border border-[#DDD7CA] px-3 py-2 text-sm focus:border-[#1F4E5F] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5C5850]">
                  {t('GL har bir hodisa ($)')}
                </label>
                <input
                  type="number"
                  value={projGlOcc}
                  onChange={(e) => setProjGlOcc(Number(e.target.value))}
                  className="mt-1 w-full rounded-md border border-[#DDD7CA] font-mono px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5C5850]">
                  {t('GL jami limit ($)')}
                </label>
                <input
                  type="number"
                  value={projGlAgg}
                  onChange={(e) => setProjGlAgg(Number(e.target.value))}
                  className="mt-1 w-full rounded-md border border-[#DDD7CA] font-mono px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5C5850]">
                  {t('Avtojavobgarlik CSL ($)')}
                </label>
                <input
                  type="number"
                  value={projAuto}
                  onChange={(e) => setProjAuto(Number(e.target.value))}
                  className="mt-1 w-full rounded-md border border-[#DDD7CA] font-mono px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5C5850]">
                  {t('Ishchilar kompensatsiyasi ($)')}
                </label>
                <input
                  type="number"
                  value={projWc}
                  onChange={(e) => setProjWc(Number(e.target.value))}
                  className="mt-1 w-full rounded-md border border-[#DDD7CA] font-mono px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#5C5850]">
                  {t('Minimal umbrella limiti ($ — ixtiyoriy bolsa 0)')}
                </label>
                <input
                  type="number"
                  value={projUmbrella}
                  onChange={(e) => setProjUmbrella(Number(e.target.value))}
                  className="mt-1 w-full rounded-md border border-[#DDD7CA] font-mono px-3 py-2 text-sm tabular-nums"
                />
              </div>
            </div>

            <div className="space-y-2 border-t border-[#DDD7CA] pt-3 text-sm">
              <label className="flex items-center justify-between cursor-pointer">
                <span>{t("Qo'shimcha sug'urtalanuvchi (CG 20 10 / 20 37)")}</span>
                <input
                  type="checkbox"
                  checked={projReqAi}
                  onChange={(e) => setProjReqAi(e.target.checked)}
                  className="h-4 w-4 accent-[#1F4E5F]"
                />
              </label>
              <label className="flex items-center justify-between cursor-pointer">
                <span>{t('Birlamchi va ulushsiz qoplama')}</span>
                <input
                  type="checkbox"
                  checked={projReqPnc}
                  onChange={(e) => setProjReqPnc(e.target.checked)}
                  className="h-4 w-4 accent-[#1F4E5F]"
                />
              </label>
              <label className="flex items-center justify-between cursor-pointer">
                <span>{t('Subrogatsiyadan voz kechish')}</span>
                <input
                  type="checkbox"
                  checked={projReqWos}
                  onChange={(e) => setProjReqWos(e.target.checked)}
                  className="h-4 w-4 accent-[#1F4E5F]"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 border-t border-[#DDD7CA] pt-4">
              <button
                type="button"
                onClick={() => setShowProjectModal(false)}
                className="rounded-md border border-[#DDD7CA] px-4 py-2 text-xs font-medium text-[#5C5850] cursor-pointer"
              >
                {t('Bekor qilish')}
              </button>
              <button
                type="submit"
                disabled={creatingProject}
                className="rounded-md bg-[#1F4E5F] px-5 py-2 text-xs font-medium text-white hover:bg-[#173B48] disabled:opacity-60 cursor-pointer"
              >
                {creatingProject ? t('Yaratilmoqda…') : t('Loyihani yaratish')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* New Vendor Modal */}
      {showVendorModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1B18]/45 p-4">
          <form
            onSubmit={handleCreateVendor}
            className="w-full max-w-md rounded-lg border border-[#DDD7CA] bg-white p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#DDD7CA] pb-3">
              <h3 className="font-display text-base font-bold text-[#1C1B18]">
                {t("Subpudratchi qo'shish")}
              </h3>
              <button
                type="button"
                onClick={() => setShowVendorModal(false)}
                className="p-1 text-[#5C5850] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5C5850]">
                {t('Kompaniya nomi')}
              </label>
              <input
                type="text"
                required
                value={vendCompany}
                onChange={(e) => setVendCompany(e.target.value)}
                placeholder={t('Baraka Santexnika MChJ')}
                className="mt-1 w-full rounded-md border border-[#DDD7CA] px-3 py-2 text-sm focus:border-[#1F4E5F] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#5C5850]">
                  {t("Faoliyat yo'nalishi")}
                </label>
                <input
                  type="text"
                  required
                  value={vendTrade}
                  onChange={(e) => setVendTrade(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#DDD7CA] px-3 py-2 text-sm focus:border-[#1F4E5F] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5C5850]">
                  {t("Mas'ul shaxs ismi")}
                </label>
                <input
                  type="text"
                  value={vendContactName}
                  onChange={(e) => setVendContactName(e.target.value)}
                  placeholder={t('Aziz Karimov')}
                  className="mt-1 w-full rounded-md border border-[#DDD7CA] px-3 py-2 text-sm focus:border-[#1F4E5F] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#5C5850]">
                  {t('Aloqa elektron pochtasi')}
                </label>
                <input
                  type="email"
                  required
                  value={vendContactEmail}
                  onChange={(e) => setVendContactEmail(e.target.value)}
                  placeholder="coi@barakasantexnika.uz"
                  className="mt-1 w-full rounded-md border border-[#DDD7CA] px-3 py-2 text-sm focus:border-[#1F4E5F] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5C5850]">
                  {t('Telefon raqami')}
                </label>
                <input
                  type="text"
                  value={vendPhone}
                  onChange={(e) => setVendPhone(e.target.value)}
                  placeholder="+998 90 123-45-67"
                  className="mt-1 w-full rounded-md border border-[#DDD7CA] px-3 py-2 text-sm focus:border-[#1F4E5F] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5C5850]">
                {t('Loyihaga biriktirish (ixtiyoriy)')}
              </label>
              <select
                value={vendProjectId}
                onChange={(e) => setVendProjectId(e.target.value ? Number(e.target.value) : '')}
                className="mt-1 w-full rounded-md border border-[#DDD7CA] bg-white px-3 py-2 text-sm focus:border-[#1F4E5F] focus:outline-none"
              >
                <option value="">{t('Biriktirilmagan')}</option>
                {workspace.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 border-t border-[#DDD7CA] pt-4">
              <button
                type="button"
                onClick={() => setShowVendorModal(false)}
                className="rounded-md border border-[#DDD7CA] px-4 py-2 text-xs font-medium text-[#5C5850] cursor-pointer"
              >
                {t('Bekor qilish')}
              </button>
              <button
                type="submit"
                disabled={creatingVendor}
                className="rounded-md bg-[#1F4E5F] px-5 py-2 text-xs font-medium text-white hover:bg-[#173B48] disabled:opacity-60 cursor-pointer"
              >
                {creatingVendor ? t("Qo'shilmoqda…") : t('Subpudratchini saqlash')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
