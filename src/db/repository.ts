import crypto from 'node:crypto';
import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  certificates,
  chaseLogs,
  organizations,
  projects,
  subscriptions,
  users,
  vendorAssignments,
  vendors,
} from './schema.ts';
import {
  evaluateCertificateAgainstProject,
  type ExtractedCertificateData,
} from '../lib/coi-audit.ts';

const FOUNDER_ADMIN_EMAIL = 'abdullaatajanovv@gmail.com';

export const PLAN_CATALOG = {
  starter: {
    name: 'Starter',
    monthlyPrice: 49,
    annualPrice: 39,
    vendorLimit: 25,
  },
  growth: {
    name: 'Growth',
    monthlyPrice: 129,
    annualPrice: 103,
    vendorLimit: 125,
  },
  portfolio: {
    name: 'Portfolio',
    monthlyPrice: 249,
    annualPrice: 199,
    vendorLimit: 500,
  },
} as const;

export type PlanTier = keyof typeof PLAN_CATALOG;

function dbError(label: string, error: unknown): Error {
  console.error(`${label}:`, error);
  return new Error('Database operation failed. Please try again.', { cause: error });
}

function generateUploadToken(): string {
  return crypto.randomBytes(24).toString('hex');
}

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export async function getOrCreateWorkspace(uid: string, email: string, fullName: string) {
  try {
    const cleanEmail = email.trim().toLowerCase();
    const isAdminEmail = cleanEmail === FOUNDER_ADMIN_EMAIL;

    const existingUserRows = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    let user = existingUserRows[0];

    if (!user) {
      const inserted = await db
        .insert(users)
        .values({
          uid,
          email: cleanEmail,
          fullName: fullName || cleanEmail.split('@')[0] || 'Workspace Owner',
          role: isAdminEmail ? 'admin' : 'owner',
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: {
            email: cleanEmail,
            fullName: fullName || cleanEmail.split('@')[0] || 'Workspace Owner',
          },
        })
        .returning();
      user = inserted[0];
    } else if (isAdminEmail && user.role !== 'admin') {
      const updated = await db
        .update(users)
        .set({ role: 'admin', email: cleanEmail })
        .where(eq(users.id, user.id))
        .returning();
      user = updated[0];
    }

    const existingOrgs = await db
      .select()
      .from(organizations)
      .where(eq(organizations.ownerUserId, user.id))
      .limit(1);

    let org = existingOrgs[0];
    let seeded = false;

    if (!org) {
      const orgName = fullName
        ? `${fullName.split(' ')[0]} Builders & Ops`
        : 'Meridian Builders LLC';
      const [createdOrg] = await db
        .insert(organizations)
        .values({
          ownerUserId: user.id,
          name: orgName,
          industryType: 'gc',
        })
        .returning();
      org = createdOrg;

      await db
        .insert(subscriptions)
        .values({
          organizationId: org.id,
          planTier: 'starter',
          status: 'active',
          vendorLimit: PLAN_CATALOG.starter.vendorLimit,
          billingCycle: 'monthly',
          currentPeriodEnd: addDaysIso(30),
        })
        .onConflictDoNothing();

      // Seed initial realistic starter portfolio once on new workspace creation
      const [proj1, proj2] = await db
        .insert(projects)
        .values([
          {
            organizationId: org.id,
            name: 'Harborview Medical Annex',
            location: 'Portland, OR',
            status: 'active',
            minGlOccurrence: 1000000,
            minGlAggregate: 2000000,
            minAutoLimit: 1000000,
            minWcLimit: 1000000,
            minUmbrellaLimit: 2000000,
            requireAdditionalInsured: true,
            requirePrimaryNonContributory: true,
            requireWaiverSubrogation: true,
          },
          {
            organizationId: org.id,
            name: 'Alder Street Mixed-Use',
            location: 'Seattle, WA',
            status: 'active',
            minGlOccurrence: 1000000,
            minGlAggregate: 2000000,
            minAutoLimit: 1000000,
            minWcLimit: 1000000,
            minUmbrellaLimit: 0,
            requireAdditionalInsured: true,
            requirePrimaryNonContributory: false,
            requireWaiverSubrogation: true,
          },
        ])
        .returning();

      const [v1, v2, v3, v4] = await db
        .insert(vendors)
        .values([
          {
            organizationId: org.id,
            companyName: 'Cascade Mechanical & HVAC',
            tradeCategory: 'HVAC / Mechanical',
            contactName: 'David Morales',
            contactEmail: 'compliance@cascademech.example',
            phone: '(503) 555-0148',
          },
          {
            organizationId: org.id,
            companyName: 'Redwood Structural Steel',
            tradeCategory: 'Structural Steel',
            contactName: 'Hannah Chen',
            contactEmail: 'certs@redwoodsteel.example',
            phone: '(206) 555-0193',
          },
          {
            organizationId: org.id,
            companyName: 'Pacific Volt Electrical',
            tradeCategory: 'Electrical',
            contactName: 'Marcus Grant',
            contactEmail: 'office@pacificvolt.example',
            phone: '(503) 555-0174',
          },
          {
            organizationId: org.id,
            companyName: 'Northline Concrete & Framing',
            tradeCategory: 'Concrete',
            contactName: 'Elena Vance',
            contactEmail: 'admin@northlineconcrete.example',
            phone: '(206) 555-0122',
          },
        ])
        .returning();

      const [a1, a2, a3, a4] = await db
        .insert(vendorAssignments)
        .values([
          {
            projectId: proj1.id,
            vendorId: v1.id,
            uploadToken: generateUploadToken(),
            complianceStatus: 'gap_detected',
            lastAuditedAt: new Date(),
          },
          {
            projectId: proj1.id,
            vendorId: v2.id,
            uploadToken: generateUploadToken(),
            complianceStatus: 'compliant',
            lastAuditedAt: new Date(),
          },
          {
            projectId: proj2.id,
            vendorId: v3.id,
            uploadToken: generateUploadToken(),
            complianceStatus: 'expiring_soon',
            lastAuditedAt: new Date(),
          },
          {
            projectId: proj2.id,
            vendorId: v4.id,
            uploadToken: generateUploadToken(),
            complianceStatus: 'pending',
          },
        ])
        .returning();

      const cert1Data: ExtractedCertificateData = {
        insurerName: 'Travelers Indemnity Co.',
        policyNumber: 'TRV-GL-904821',
        effectiveDate: addDaysIso(-210),
        expirationDate: addDaysIso(155),
        glEachOccurrence: 1000000,
        glAggregate: 2000000,
        autoLimit: 1000000,
        wcLimit: 1000000,
        umbrellaLimit: 1000000,
        hasAdditionalInsured: true,
        hasPrimaryNonContributory: false,
        hasWaiverSubrogation: false,
        aiSummary:
          "Umumiy javobgarlik va avto limitlari $1M/$2M talabiga mos, biroq Umbrella limiti $1M ga yetmaydi hamda Primary & Non-Contributory va Waiver of Subrogation shartlari tasdiqlanmagan.",
      };
      const eval1 = evaluateCertificateAgainstProject(cert1Data, proj1);

      const cert2Data: ExtractedCertificateData = {
        insurerName: 'Chubb Commercial Insurance',
        policyNumber: 'CHB-883412-OR',
        effectiveDate: addDaysIso(-120),
        expirationDate: addDaysIso(245),
        glEachOccurrence: 2000000,
        glAggregate: 4000000,
        autoLimit: 1000000,
        wcLimit: 1000000,
        umbrellaLimit: 5000000,
        hasAdditionalInsured: true,
        hasPrimaryNonContributory: true,
        hasWaiverSubrogation: true,
        aiSummary:
          "Umumiy javobgarlik, avto, ishchilar sug'urtasi va $5M Umbrella limitlari hamda CG 20 10 / CG 20 37 va Waiver qo'shimcha shartlari to'liq tasdiqlandi.",
      };
      const eval2 = evaluateCertificateAgainstProject(cert2Data, proj1);

      const cert3Data: ExtractedCertificateData = {
        insurerName: 'Liberty Mutual Fire Ins.',
        policyNumber: 'LMF-44109-WA',
        effectiveDate: addDaysIso(-345),
        expirationDate: addDaysIso(20),
        glEachOccurrence: 1000000,
        glAggregate: 2000000,
        autoLimit: 1000000,
        wcLimit: 1000000,
        umbrellaLimit: 0,
        hasAdditionalInsured: true,
        hasPrimaryNonContributory: true,
        hasWaiverSubrogation: true,
        aiSummary:
          "Barcha majburiy shartlar va limitlar talabga mos, biroq polis muddati 20 kundan keyin tugaydi. Yangilangan sertifikat so'rash tavsiya etiladi.",
      };
      const eval3 = evaluateCertificateAgainstProject(cert3Data, proj2);

      await db.insert(certificates).values([
        {
          assignmentId: a1.id,
          ...cert1Data,
          auditFindingsJson: JSON.stringify(eval1.findings),
          rawDocumentName: 'Cascade_ACORD25_2026.pdf',
          uploadedBy: 'vendor_portal',
        },
        {
          assignmentId: a2.id,
          ...cert2Data,
          auditFindingsJson: JSON.stringify(eval2.findings),
          rawDocumentName: 'Redwood_COI_Endorsed.pdf',
          uploadedBy: 'manager',
        },
        {
          assignmentId: a3.id,
          ...cert3Data,
          auditFindingsJson: JSON.stringify(eval3.findings),
          rawDocumentName: 'PacificVolt_ACORD25.pdf',
          uploadedBy: 'vendor_portal',
        },
      ]);

      await db
        .update(vendorAssignments)
        .set({ complianceStatus: eval1.complianceStatus })
        .where(eq(vendorAssignments.id, a1.id));
      await db
        .update(vendorAssignments)
        .set({ complianceStatus: eval2.complianceStatus })
        .where(eq(vendorAssignments.id, a2.id));
      await db
        .update(vendorAssignments)
        .set({ complianceStatus: eval3.complianceStatus })
        .where(eq(vendorAssignments.id, a3.id));

      seeded = true;
    }

    return { user, org, seeded };
  } catch (error) {
    throw dbError('getOrCreateWorkspace', error);
  }
}

export async function getWorkspacePayload(uid: string, email: string, fullName: string) {
  try {
    const { user, org } = await getOrCreateWorkspace(uid, email, fullName);

    const [subRows, projectRows, vendorRows] = await Promise.all([
      db
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.organizationId, org.id))
        .limit(1),
      db
        .select()
        .from(projects)
        .where(eq(projects.organizationId, org.id))
        .orderBy(desc(projects.createdAt)),
      db
        .select()
        .from(vendors)
        .where(eq(vendors.organizationId, org.id))
        .orderBy(desc(vendors.createdAt)),
    ]);

    const subscription = subRows[0] ?? null;

    const assignmentRows = await db
      .select({
        assignment: vendorAssignments,
        project: projects,
        vendor: vendors,
      })
      .from(vendorAssignments)
      .innerJoin(projects, eq(vendorAssignments.projectId, projects.id))
      .innerJoin(vendors, eq(vendorAssignments.vendorId, vendors.id))
      .where(eq(projects.organizationId, org.id))
      .orderBy(desc(vendorAssignments.createdAt));

    const certRows = await db
      .select({
        cert: certificates,
      })
      .from(certificates)
      .innerJoin(vendorAssignments, eq(certificates.assignmentId, vendorAssignments.id))
      .innerJoin(projects, eq(vendorAssignments.projectId, projects.id))
      .where(eq(projects.organizationId, org.id))
      .orderBy(desc(certificates.createdAt));

    const chaseRows = await db
      .select({
        chase: chaseLogs,
      })
      .from(chaseLogs)
      .innerJoin(vendorAssignments, eq(chaseLogs.assignmentId, vendorAssignments.id))
      .innerJoin(projects, eq(vendorAssignments.projectId, projects.id))
      .where(eq(projects.organizationId, org.id))
      .orderBy(desc(chaseLogs.createdAt))
      .limit(50);

    const latestCertByAssignment = new Map<number, typeof certificates.$inferSelect>();
    for (const row of certRows) {
      if (!latestCertByAssignment.has(row.cert.assignmentId)) {
        latestCertByAssignment.set(row.cert.assignmentId, row.cert);
      }
    }

    const assignments = assignmentRows.map(({ assignment, project, vendor }) => {
      const latestCert = latestCertByAssignment.get(assignment.id) ?? null;
      return {
        ...assignment,
        projectName: project.name,
        projectLocation: project.location,
        projectRequirements: {
          minGlOccurrence: project.minGlOccurrence,
          minGlAggregate: project.minGlAggregate,
          minAutoLimit: project.minAutoLimit,
          minWcLimit: project.minWcLimit,
          minUmbrellaLimit: project.minUmbrellaLimit,
          requireAdditionalInsured: project.requireAdditionalInsured,
          requirePrimaryNonContributory: project.requirePrimaryNonContributory,
          requireWaiverSubrogation: project.requireWaiverSubrogation,
        },
        vendorCompanyName: vendor.companyName,
        vendorTradeCategory: vendor.tradeCategory,
        vendorContactName: vendor.contactName,
        vendorContactEmail: vendor.contactEmail,
        latestCertificate: latestCert
          ? {
              ...latestCert,
              findings: JSON.parse(latestCert.auditFindingsJson || '[]'),
            }
          : null,
      };
    });

    return {
      user,
      organization: org,
      subscription,
      projects: projectRows,
      vendors: vendorRows,
      assignments,
      chaseLogs: chaseRows.map((r) => r.chase),
    };
  } catch (error) {
    throw dbError('getWorkspacePayload', error);
  }
}

export async function updateOrganizationSettings(
  orgId: number,
  input: {
    name: string;
    industryType: string;
    defaultGlOccurrence: number;
    defaultGlAggregate: number;
    defaultAutoLimit: number;
    defaultWcLimit: number;
    requireAdditionalInsured: boolean;
    requirePrimaryNonContributory: boolean;
    requireWaiverSubrogation: boolean;
  },
) {
  try {
    const [updated] = await db
      .update(organizations)
      .set(input)
      .where(eq(organizations.id, orgId))
      .returning();
    return updated;
  } catch (error) {
    throw dbError('updateOrganizationSettings', error);
  }
}

export async function updateUserProfileName(userId: number, fullName: string) {
  try {
    const [updated] = await db
      .update(users)
      .set({ fullName })
      .where(eq(users.id, userId))
      .returning();
    return updated;
  } catch (error) {
    throw dbError('updateUserProfileName', error);
  }
}

export async function createProject(
  orgId: number,
  input: {
    name: string;
    location: string;
    minGlOccurrence: number;
    minGlAggregate: number;
    minAutoLimit: number;
    minWcLimit: number;
    minUmbrellaLimit: number;
    requireAdditionalInsured: boolean;
    requirePrimaryNonContributory: boolean;
    requireWaiverSubrogation: boolean;
  },
) {
  try {
    const [created] = await db
      .insert(projects)
      .values({
        organizationId: orgId,
        status: 'active',
        ...input,
      })
      .returning();
    return created;
  } catch (error) {
    throw dbError('createProject', error);
  }
}

export async function deleteProject(orgId: number, projectId: number) {
  try {
    const [deleted] = await db
      .delete(projects)
      .where(and(eq(projects.id, projectId), eq(projects.organizationId, orgId)))
      .returning();
    return deleted ?? null;
  } catch (error) {
    throw dbError('deleteProject', error);
  }
}

export async function createVendorAndAssign(
  orgId: number,
  input: {
    companyName: string;
    tradeCategory: string;
    contactName: string;
    contactEmail: string;
    phone: string;
    projectId?: number;
  },
) {
  try {
    const [sub] = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.organizationId, orgId))
      .limit(1);

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vendors)
      .where(eq(vendors.organizationId, orgId));

    const limit = sub?.vendorLimit ?? PLAN_CATALOG.starter.vendorLimit;
    if (count >= limit) {
      return { quotaExceeded: true as const, limit };
    }

    const [createdVendor] = await db
      .insert(vendors)
      .values({
        organizationId: orgId,
        companyName: input.companyName,
        tradeCategory: input.tradeCategory,
        contactName: input.contactName,
        contactEmail: input.contactEmail,
        phone: input.phone,
      })
      .returning();

    let assignment = null;
    if (input.projectId) {
      const [proj] = await db
        .select()
        .from(projects)
        .where(and(eq(projects.id, input.projectId), eq(projects.organizationId, orgId)))
        .limit(1);

      if (proj) {
        const [createdAssign] = await db
          .insert(vendorAssignments)
          .values({
            projectId: proj.id,
            vendorId: createdVendor.id,
            uploadToken: generateUploadToken(),
            complianceStatus: 'pending',
          })
          .returning();
        assignment = createdAssign;
      }
    }

    return { quotaExceeded: false as const, vendor: createdVendor, assignment };
  } catch (error) {
    throw dbError('createVendorAndAssign', error);
  }
}

export async function assignVendorToProject(
  orgId: number,
  projectId: number,
  vendorId: number,
) {
  try {
    const [proj] = await db
      .select()
      .from(projects)
      .where(and(eq(projects.id, projectId), eq(projects.organizationId, orgId)))
      .limit(1);
    const [vend] = await db
      .select()
      .from(vendors)
      .where(and(eq(vendors.id, vendorId), eq(vendors.organizationId, orgId)))
      .limit(1);

    if (!proj || !vend) return null;

    const existing = await db
      .select()
      .from(vendorAssignments)
      .where(
        and(
          eq(vendorAssignments.projectId, projectId),
          eq(vendorAssignments.vendorId, vendorId),
        ),
      )
      .limit(1);

    if (existing[0]) return existing[0];

    const [created] = await db
      .insert(vendorAssignments)
      .values({
        projectId,
        vendorId,
        uploadToken: generateUploadToken(),
        complianceStatus: 'pending',
      })
      .returning();
    return created;
  } catch (error) {
    throw dbError('assignVendorToProject', error);
  }
}

export async function deleteVendor(orgId: number, vendorId: number) {
  try {
    const [deleted] = await db
      .delete(vendors)
      .where(and(eq(vendors.id, vendorId), eq(vendors.organizationId, orgId)))
      .returning();
    return deleted ?? null;
  } catch (error) {
    throw dbError('deleteVendor', error);
  }
}

export async function getAssignmentForOrg(orgId: number, assignmentId: number) {
  try {
    const rows = await db
      .select({
        assignment: vendorAssignments,
        project: projects,
        vendor: vendors,
      })
      .from(vendorAssignments)
      .innerJoin(projects, eq(vendorAssignments.projectId, projects.id))
      .innerJoin(vendors, eq(vendorAssignments.vendorId, vendors.id))
      .where(and(eq(vendorAssignments.id, assignmentId), eq(projects.organizationId, orgId)))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    throw dbError('getAssignmentForOrg', error);
  }
}

export async function getAssignmentByUploadToken(token: string) {
  try {
    const rows = await db
      .select({
        assignment: vendorAssignments,
        project: projects,
        vendor: vendors,
        organizationName: organizations.name,
      })
      .from(vendorAssignments)
      .innerJoin(projects, eq(vendorAssignments.projectId, projects.id))
      .innerJoin(vendors, eq(vendorAssignments.vendorId, vendors.id))
      .innerJoin(organizations, eq(projects.organizationId, organizations.id))
      .where(eq(vendorAssignments.uploadToken, token))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    throw dbError('getAssignmentByUploadToken', error);
  }
}

export async function recordCertificateAudit(
  assignmentId: number,
  projectReq: typeof projects.$inferSelect,
  extracted: ExtractedCertificateData,
  fileName: string,
  uploadedBy: 'manager' | 'vendor_portal',
) {
  try {
    const evaluated = evaluateCertificateAgainstProject(extracted, projectReq);

    const [cert] = await db
      .insert(certificates)
      .values({
        assignmentId,
        insurerName: extracted.insurerName,
        policyNumber: extracted.policyNumber,
        effectiveDate: extracted.effectiveDate,
        expirationDate: extracted.expirationDate,
        glEachOccurrence: extracted.glEachOccurrence,
        glAggregate: extracted.glAggregate,
        autoLimit: extracted.autoLimit,
        wcLimit: extracted.wcLimit,
        umbrellaLimit: extracted.umbrellaLimit,
        hasAdditionalInsured: extracted.hasAdditionalInsured,
        hasPrimaryNonContributory: extracted.hasPrimaryNonContributory,
        hasWaiverSubrogation: extracted.hasWaiverSubrogation,
        auditFindingsJson: JSON.stringify(evaluated.findings),
        rawDocumentName: fileName,
        aiSummary: extracted.aiSummary,
        uploadedBy,
      })
      .returning();

    const [updatedAssignment] = await db
      .update(vendorAssignments)
      .set({
        complianceStatus: evaluated.complianceStatus,
        lastAuditedAt: new Date(),
      })
      .where(eq(vendorAssignments.id, assignmentId))
      .returning();

    return {
      certificate: {
        ...cert,
        findings: evaluated.findings,
      },
      assignment: updatedAssignment,
      evaluated,
    };
  } catch (error) {
    throw dbError('recordCertificateAudit', error);
  }
}

export async function recordChaseLog(
  assignmentId: number,
  userId: number,
  recipientEmail: string,
  subject: string,
  messageBody: string,
) {
  try {
    const [created] = await db
      .insert(chaseLogs)
      .values({
        assignmentId,
        sentByUserId: userId,
        recipientEmail,
        subject,
        messageBody,
      })
      .returning();
    return created;
  } catch (error) {
    throw dbError('recordChaseLog', error);
  }
}

export async function updateSubscriptionPlan(
  orgId: number,
  planTier: PlanTier,
  billingCycle: 'monthly' | 'annual',
  stripeCustomerId = '',
) {
  try {
    const spec = PLAN_CATALOG[planTier];
    const [updated] = await db
      .insert(subscriptions)
      .values({
        organizationId: orgId,
        planTier,
        status: 'active',
        vendorLimit: spec.vendorLimit,
        billingCycle,
        stripeCustomerId,
        currentPeriodEnd: addDaysIso(billingCycle === 'annual' ? 365 : 30),
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: subscriptions.organizationId,
        set: {
          planTier,
          status: 'active',
          vendorLimit: spec.vendorLimit,
          billingCycle,
          stripeCustomerId,
          currentPeriodEnd: addDaysIso(billingCycle === 'annual' ? 365 : 30),
          updatedAt: new Date(),
        },
      })
      .returning();
    return updated;
  } catch (error) {
    throw dbError('updateSubscriptionPlan', error);
  }
}

export async function getAdminOverview() {
  try {
    const [orgCountRows, userCountRows, vendorCountRows, certCountRows, subRows, recentOrgs] =
      await Promise.all([
        db.select({ count: sql<number>`count(*)::int` }).from(organizations),
        db.select({ count: sql<number>`count(*)::int` }).from(users),
        db.select({ count: sql<number>`count(*)::int` }).from(vendors),
        db.select({ count: sql<number>`count(*)::int` }).from(certificates),
        db.select().from(subscriptions),
        db
          .select({
            id: organizations.id,
            name: organizations.name,
            industryType: organizations.industryType,
            createdAt: organizations.createdAt,
            ownerEmail: users.email,
            planTier: subscriptions.planTier,
            billingCycle: subscriptions.billingCycle,
            vendorLimit: subscriptions.vendorLimit,
          })
          .from(organizations)
          .innerJoin(users, eq(organizations.ownerUserId, users.id))
          .leftJoin(subscriptions, eq(subscriptions.organizationId, organizations.id))
          .orderBy(desc(organizations.createdAt))
          .limit(20),
      ]);

    const statusRows = await db
      .select({
        status: vendorAssignments.complianceStatus,
        count: sql<number>`count(*)::int`,
      })
      .from(vendorAssignments)
      .groupBy(vendorAssignments.complianceStatus);

    let estimatedMrr = 0;
    for (const s of subRows) {
      const tier = (s.planTier as PlanTier) in PLAN_CATALOG ? (s.planTier as PlanTier) : 'starter';
      const spec = PLAN_CATALOG[tier];
      estimatedMrr += s.billingCycle === 'annual' ? spec.annualPrice : spec.monthlyPrice;
    }

    return {
      totals: {
        organizations: orgCountRows[0]?.count ?? 0,
        users: userCountRows[0]?.count ?? 0,
        vendors: vendorCountRows[0]?.count ?? 0,
        certificatesAudited: certCountRows[0]?.count ?? 0,
        estimatedMrr,
      },
      statusBreakdown: statusRows,
      organizations: recentOrgs,
    };
  } catch (error) {
    throw dbError('getAdminOverview', error);
  }
}
