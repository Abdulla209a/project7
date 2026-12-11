export type ComplianceStatus =
  | 'pending'
  | 'compliant'
  | 'gap_detected'
  | 'expiring_soon'
  | 'expired';

export interface AuditFinding {
  code: string;
  category: 'limit' | 'endorsement' | 'expiration';
  severity: 'pass' | 'warning' | 'fail';
  label: string;
  expected: string;
  actual: string;
  detail: string;
}

export interface CertificateRecord {
  id: number;
  assignmentId: number;
  insurerName: string;
  policyNumber: string;
  effectiveDate: string;
  expirationDate: string;
  glEachOccurrence: number;
  glAggregate: number;
  autoLimit: number;
  wcLimit: number;
  umbrellaLimit: number;
  hasAdditionalInsured: boolean;
  hasPrimaryNonContributory: boolean;
  hasWaiverSubrogation: boolean;
  rawDocumentName: string;
  aiSummary: string;
  uploadedBy: string;
  createdAt: string;
  findings: AuditFinding[];
}

export interface ProjectRecord {
  id: number;
  organizationId: number;
  name: string;
  location: string;
  status: string;
  minGlOccurrence: number;
  minGlAggregate: number;
  minAutoLimit: number;
  minWcLimit: number;
  minUmbrellaLimit: number;
  requireAdditionalInsured: boolean;
  requirePrimaryNonContributory: boolean;
  requireWaiverSubrogation: boolean;
  createdAt: string;
}

export interface VendorRecord {
  id: number;
  organizationId: number;
  companyName: string;
  tradeCategory: string;
  contactName: string;
  contactEmail: string;
  phone: string;
  createdAt: string;
}

export interface AssignmentRecord {
  id: number;
  projectId: number;
  vendorId: number;
  uploadToken: string;
  complianceStatus: ComplianceStatus;
  lastAuditedAt: string | null;
  createdAt: string;
  projectName: string;
  projectLocation: string;
  projectRequirements: {
    minGlOccurrence: number;
    minGlAggregate: number;
    minAutoLimit: number;
    minWcLimit: number;
    minUmbrellaLimit: number;
    requireAdditionalInsured: boolean;
    requirePrimaryNonContributory: boolean;
    requireWaiverSubrogation: boolean;
  };
  vendorCompanyName: string;
  vendorTradeCategory: string;
  vendorContactName: string;
  vendorContactEmail: string;
  latestCertificate: CertificateRecord | null;
}

export interface ChaseLogRecord {
  id: number;
  assignmentId: number;
  recipientEmail: string;
  subject: string;
  messageBody: string;
  createdAt: string;
}

export interface OrganizationRecord {
  id: number;
  ownerUserId: number;
  name: string;
  industryType: 'gc' | 'property_manager';
  defaultGlOccurrence: number;
  defaultGlAggregate: number;
  defaultAutoLimit: number;
  defaultWcLimit: number;
  requireAdditionalInsured: boolean;
  requirePrimaryNonContributory: boolean;
  requireWaiverSubrogation: boolean;
  createdAt: string;
}

export interface SubscriptionRecord {
  id: number;
  organizationId: number;
  planTier: 'starter' | 'growth' | 'portfolio';
  status: string;
  vendorLimit: number;
  billingCycle: 'monthly' | 'annual';
  stripeCustomerId: string;
  currentPeriodEnd: string;
}

export interface UserRecord {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  role: 'owner' | 'admin';
}

export interface WorkspacePayload {
  user: UserRecord;
  organization: OrganizationRecord;
  subscription: SubscriptionRecord | null;
  projects: ProjectRecord[];
  vendors: VendorRecord[];
  assignments: AssignmentRecord[];
  chaseLogs: ChaseLogRecord[];
}

export interface AdminOverviewPayload {
  totals: {
    organizations: number;
    users: number;
    vendors: number;
    certificatesAudited: number;
    estimatedMrr: number;
  };
  statusBreakdown: Array<{ status: string; count: number }>;
  organizations: Array<{
    id: number;
    name: string;
    industryType: string;
    createdAt: string;
    ownerEmail: string;
    planTier: string | null;
    billingCycle: string | null;
    vendorLimit: number | null;
  }>;
}
