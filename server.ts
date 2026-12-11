import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  assignVendorToProject,
  createProject,
  createVendorAndAssign,
  deleteProject,
  deleteVendor,
  getAdminOverview,
  getAssignmentByUploadToken,
  getAssignmentForOrg,
  getOrCreateWorkspace,
  getWorkspacePayload,
  PLAN_CATALOG,
  recordCertificateAudit,
  recordChaseLog,
  updateOrganizationSettings,
  updateSubscriptionPlan,
  updateUserProfileName,
  type PlanTier,
} from './src/db/repository.ts';
import {
  extractCertificateWithGemini,
  type ExtractedCertificateData,
} from './src/lib/coi-audit.ts';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = 3000;

app.set('trust proxy', 1);
app.use(express.json({ limit: '12mb' }));

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

const orgSettingsSchema = z.object({
  name: z.string().trim().min(2).max(120),
  industryType: z.enum(['gc', 'property_manager']),
  defaultGlOccurrence: z.number().int().min(0).max(50000000),
  defaultGlAggregate: z.number().int().min(0).max(100000000),
  defaultAutoLimit: z.number().int().min(0).max(50000000),
  defaultWcLimit: z.number().int().min(0).max(50000000),
  requireAdditionalInsured: z.boolean(),
  requirePrimaryNonContributory: z.boolean(),
  requireWaiverSubrogation: z.boolean(),
  fullName: z.string().trim().min(1).max(120).optional(),
});

const createProjectSchema = z.object({
  name: z.string().trim().min(2).max(120),
  location: z.string().trim().max(120).default(''),
  minGlOccurrence: z.number().int().min(0).max(50000000),
  minGlAggregate: z.number().int().min(0).max(100000000),
  minAutoLimit: z.number().int().min(0).max(50000000),
  minWcLimit: z.number().int().min(0).max(50000000),
  minUmbrellaLimit: z.number().int().min(0).max(100000000).default(0),
  requireAdditionalInsured: z.boolean(),
  requirePrimaryNonContributory: z.boolean(),
  requireWaiverSubrogation: z.boolean(),
});

const createVendorSchema = z.object({
  companyName: z.string().trim().min(2).max(120),
  tradeCategory: z.string().trim().min(2).max(80),
  contactName: z.string().trim().max(120).default(''),
  contactEmail: z.string().trim().email().max(160),
  phone: z.string().trim().max(40).default(''),
  projectId: z.number().int().positive().optional(),
});

const auditInputSchema = z.object({
  mode: z.enum(['ai_document', 'manual']),
  certificateText: z.string().max(40000).optional(),
  fileBase64: z.string().max(11500000).optional(),
  mimeType: z.string().max(100).optional(),
  fileName: z.string().max(180).optional(),
  manualData: z
    .object({
      insurerName: z.string().trim().min(1).max(120),
      policyNumber: z.string().trim().min(1).max(80),
      effectiveDate: z.string().trim().max(20),
      expirationDate: z.string().trim().min(4).max(20),
      glEachOccurrence: z.number().int().min(0).max(100000000),
      glAggregate: z.number().int().min(0).max(100000000),
      autoLimit: z.number().int().min(0).max(100000000),
      wcLimit: z.number().int().min(0).max(100000000),
      umbrellaLimit: z.number().int().min(0).max(100000000),
      hasAdditionalInsured: z.boolean(),
      hasPrimaryNonContributory: z.boolean(),
      hasWaiverSubrogation: z.boolean(),
      aiSummary: z.string().max(800).optional(),
    })
    .optional(),
});

const chaseInputSchema = z.object({
  recipientEmail: z.string().trim().email().max(160),
  subject: z.string().trim().min(3).max(200),
  messageBody: z.string().trim().min(10).max(4000),
});

const checkoutSchema = z.object({
  planTier: z.enum(['starter', 'growth', 'portfolio']),
  billingCycle: z.enum(['monthly', 'annual']),
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'clearcert' });
});

app.get('/api/workspace', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email ?? '';
    const fullName = typeof req.user!.name === 'string' ? req.user!.name : '';
    const payload = await getWorkspacePayload(uid, email, fullName);
    res.json(payload);
  } catch (error) {
    console.error('GET /api/workspace failed:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load workspace' });
  }
});

app.patch('/api/organization', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = orgSettingsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid organization settings payload' });
      return;
    }

    const { user, org } = await getOrCreateWorkspace(
      req.user!.uid,
      req.user!.email ?? '',
      typeof req.user!.name === 'string' ? req.user!.name : '',
    );

    const { fullName, ...orgFields } = parsed.data;
    const updatedOrg = await updateOrganizationSettings(org.id, orgFields);
    let updatedUser = user;
    if (fullName) {
      updatedUser = await updateUserProfileName(user.id, fullName);
    }

    res.json({ organization: updatedOrg, user: updatedUser });
  } catch (error) {
    console.error('PATCH /api/organization failed:', error);
    res.status(500).json({ error: 'Failed to update settings' });
  }
});

app.post('/api/projects', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = createProjectSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid project payload' });
      return;
    }

    const { org } = await getOrCreateWorkspace(
      req.user!.uid,
      req.user!.email ?? '',
      typeof req.user!.name === 'string' ? req.user!.name : '',
    );
    const project = await createProject(org.id, parsed.data);
    res.status(201).json({ project });
  } catch (error) {
    console.error('POST /api/projects failed:', error);
    res.status(500).json({ error: 'Failed to create project' });
  }
});

app.delete('/api/projects/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const projectId = Number(req.params.id);
    if (!Number.isInteger(projectId) || projectId <= 0) {
      res.status(400).json({ error: 'Invalid project ID' });
      return;
    }

    const { org } = await getOrCreateWorkspace(
      req.user!.uid,
      req.user!.email ?? '',
      typeof req.user!.name === 'string' ? req.user!.name : '',
    );
    const deleted = await deleteProject(org.id, projectId);
    if (!deleted) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    res.json({ deletedId: deleted.id });
  } catch (error) {
    console.error('DELETE /api/projects/:id failed:', error);
    res.status(500).json({ error: 'Failed to delete project' });
  }
});

app.post('/api/vendors', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = createVendorSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid vendor details' });
      return;
    }

    const { org } = await getOrCreateWorkspace(
      req.user!.uid,
      req.user!.email ?? '',
      typeof req.user!.name === 'string' ? req.user!.name : '',
    );

    const result = await createVendorAndAssign(org.id, parsed.data);
    if (result.quotaExceeded) {
      res.status(402).json({
        error: `Active vendor limit (${result.limit}) reached for your current plan. Upgrade in Billing to add more subcontractors.`,
      });
      return;
    }

    res.status(201).json({ vendor: result.vendor, assignment: result.assignment });
  } catch (error) {
    console.error('POST /api/vendors failed:', error);
    res.status(500).json({ error: 'Failed to add vendor' });
  }
});

app.delete('/api/vendors/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const vendorId = Number(req.params.id);
    if (!Number.isInteger(vendorId) || vendorId <= 0) {
      res.status(400).json({ error: 'Invalid vendor ID' });
      return;
    }

    const { org } = await getOrCreateWorkspace(
      req.user!.uid,
      req.user!.email ?? '',
      typeof req.user!.name === 'string' ? req.user!.name : '',
    );
    const deleted = await deleteVendor(org.id, vendorId);
    if (!deleted) {
      res.status(404).json({ error: 'Vendor not found' });
      return;
    }
    res.json({ deletedId: deleted.id });
  } catch (error) {
    console.error('DELETE /api/vendors/:id failed:', error);
    res.status(500).json({ error: 'Failed to remove vendor' });
  }
});

app.post('/api/assignments', requireAuth, async (req: AuthRequest, res) => {
  try {
    const projectId = Number(req.body?.projectId);
    const vendorId = Number(req.body?.vendorId);
    if (!Number.isInteger(projectId) || !Number.isInteger(vendorId)) {
      res.status(400).json({ error: 'Valid projectId and vendorId are required' });
      return;
    }

    const { org } = await getOrCreateWorkspace(
      req.user!.uid,
      req.user!.email ?? '',
      typeof req.user!.name === 'string' ? req.user!.name : '',
    );
    const assignment = await assignVendorToProject(org.id, projectId, vendorId);
    if (!assignment) {
      res.status(404).json({ error: 'Project or vendor not found' });
      return;
    }
    res.status(201).json({ assignment });
  } catch (error) {
    console.error('POST /api/assignments failed:', error);
    res.status(500).json({ error: 'Failed to create assignment' });
  }
});

async function runAuditPipeline(
  assignmentId: number,
  projectReq: Parameters<typeof recordCertificateAudit>[1],
  body: unknown,
  uploadedBy: 'manager' | 'vendor_portal',
) {
  const parsed = auditInputSchema.safeParse(body);
  if (!parsed.success) {
    return { status: 400 as const, error: 'Invalid audit payload' };
  }

  const input = parsed.data;
  let extracted: ExtractedCertificateData;
  let docName = input.fileName || 'Direct Policy Entry';

  if (input.mode === 'manual') {
    if (!input.manualData) {
      return { status: 400 as const, error: 'Manual policy fields are required' };
    }
    extracted = {
      ...input.manualData,
      aiSummary:
        input.manualData.aiSummary?.trim() ||
        'Audited deterministically from verified policy figures.',
    };
  } else {
    if (!input.certificateText?.trim() && !input.fileBase64) {
      return {
        status: 400 as const,
        error: 'Upload a COI PDF/image or paste certificate text to run an AI audit.',
      };
    }

    if (input.fileBase64) {
      if (!input.mimeType || !ALLOWED_MIME_TYPES.has(input.mimeType)) {
        return {
          status: 400 as const,
          error: 'Supported formats are PDF, PNG, JPG, or WEBP.',
        };
      }
      docName = input.fileName || 'Uploaded_COI.pdf';
    } else {
      docName = input.fileName || 'Pasted_Certificate_Text.txt';
    }

    extracted = await extractCertificateWithGemini({
      certificateText: input.certificateText,
      fileBase64: input.fileBase64,
      mimeType: input.mimeType,
      fileName: docName,
    });
  }

  const result = await recordCertificateAudit(
    assignmentId,
    projectReq,
    extracted,
    docName,
    uploadedBy,
  );
  return { status: 200 as const, result };
}

app.post('/api/assignments/:id/audit', requireAuth, async (req: AuthRequest, res) => {
  try {
    const assignmentId = Number(req.params.id);
    if (!Number.isInteger(assignmentId) || assignmentId <= 0) {
      res.status(400).json({ error: 'Invalid assignment ID' });
      return;
    }

    const { org } = await getOrCreateWorkspace(
      req.user!.uid,
      req.user!.email ?? '',
      typeof req.user!.name === 'string' ? req.user!.name : '',
    );

    const match = await getAssignmentForOrg(org.id, assignmentId);
    if (!match) {
      res.status(404).json({ error: 'Vendor assignment not found' });
      return;
    }

    const outcome = await runAuditPipeline(
      match.assignment.id,
      match.project,
      req.body,
      'manager',
    );
    if (outcome.status !== 200) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json(outcome.result);
  } catch (error) {
    console.error('POST /api/assignments/:id/audit failed:', error);
    const message = error instanceof Error ? error.message : 'COI audit failed';
    res.status(502).json({ error: message });
  }
});

app.post('/api/assignments/:id/chase', requireAuth, async (req: AuthRequest, res) => {
  try {
    const assignmentId = Number(req.params.id);
    if (!Number.isInteger(assignmentId) || assignmentId <= 0) {
      res.status(400).json({ error: 'Invalid assignment ID' });
      return;
    }

    const parsed = chaseInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid notice payload' });
      return;
    }

    const { user, org } = await getOrCreateWorkspace(
      req.user!.uid,
      req.user!.email ?? '',
      typeof req.user!.name === 'string' ? req.user!.name : '',
    );

    const match = await getAssignmentForOrg(org.id, assignmentId);
    if (!match) {
      res.status(404).json({ error: 'Vendor assignment not found' });
      return;
    }

    const chase = await recordChaseLog(
      match.assignment.id,
      user.id,
      parsed.data.recipientEmail,
      parsed.data.subject,
      parsed.data.messageBody,
    );
    res.status(201).json({ chase });
  } catch (error) {
    console.error('POST /api/assignments/:id/chase failed:', error);
    res.status(500).json({ error: 'Failed to log deficiency notice' });
  }
});

// Public Tokenized Vendor Upload Portal (no user sign-in required; strictly scoped to single uploadToken)
app.get('/api/public/submit/:token', async (req, res) => {
  try {
    const token = String(req.params.token || '').trim();
    if (!/^[a-f0-9]{24,64}$/i.test(token)) {
      res.status(404).json({ error: 'Invalid or expired upload link' });
      return;
    }

    const match = await getAssignmentByUploadToken(token);
    if (!match) {
      res.status(404).json({ error: 'Upload link not found' });
      return;
    }

    res.json({
      organizationName: match.organizationName,
      projectName: match.project.name,
      projectLocation: match.project.location,
      vendorCompanyName: match.vendor.companyName,
      tradeCategory: match.vendor.tradeCategory,
      complianceStatus: match.assignment.complianceStatus,
      requirements: {
        minGlOccurrence: match.project.minGlOccurrence,
        minGlAggregate: match.project.minGlAggregate,
        minAutoLimit: match.project.minAutoLimit,
        minWcLimit: match.project.minWcLimit,
        minUmbrellaLimit: match.project.minUmbrellaLimit,
        requireAdditionalInsured: match.project.requireAdditionalInsured,
        requirePrimaryNonContributory: match.project.requirePrimaryNonContributory,
        requireWaiverSubrogation: match.project.requireWaiverSubrogation,
      },
    });
  } catch (error) {
    console.error('GET /api/public/submit/:token failed:', error);
    res.status(500).json({ error: 'Failed to load upload portal' });
  }
});

app.post('/api/public/submit/:token', async (req, res) => {
  try {
    const token = String(req.params.token || '').trim();
    if (!/^[a-f0-9]{24,64}$/i.test(token)) {
      res.status(404).json({ error: 'Invalid upload link' });
      return;
    }

    const match = await getAssignmentByUploadToken(token);
    if (!match) {
      res.status(404).json({ error: 'Upload link not found' });
      return;
    }

    const outcome = await runAuditPipeline(
      match.assignment.id,
      match.project,
      req.body,
      'vendor_portal',
    );
    if (outcome.status !== 200) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json(outcome.result);
  } catch (error) {
    console.error('POST /api/public/submit/:token failed:', error);
    const message = error instanceof Error ? error.message : 'COI submission failed';
    res.status(502).json({ error: message });
  }
});

app.post('/api/billing/checkout', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = checkoutSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid billing plan selection' });
      return;
    }

    const { org } = await getOrCreateWorkspace(
      req.user!.uid,
      req.user!.email ?? '',
      typeof req.user!.name === 'string' ? req.user!.name : '',
    );

    const planTier: PlanTier = parsed.data.planTier;
    const billingCycle = parsed.data.billingCycle;
    const planSpec = PLAN_CATALOG[planTier];
    const unitAmountCents =
      (billingCycle === 'annual' ? planSpec.annualPrice * 12 : planSpec.monthlyPrice) * 100;

    const stripeSecret = process.env.STRIPE_SECRET_KEY?.trim();
    const appUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');

    // Real Stripe Checkout Session when STRIPE_SECRET_KEY is configured
    if (stripeSecret && stripeSecret.startsWith('sk_')) {
      const form = new URLSearchParams({
        mode: 'subscription',
        success_url: `${appUrl}/?billing=success&tier=${planTier}`,
        cancel_url: `${appUrl}/?billing=cancelled`,
        'line_items[0][price_data][currency]': 'usd',
        'line_items[0][price_data][unit_amount]': String(unitAmountCents),
        'line_items[0][price_data][recurring][interval]': billingCycle === 'annual' ? 'year' : 'month',
        'line_items[0][price_data][product_data][name]': `ClearCert ${planSpec.name} Plan (${planSpec.vendorLimit} vendors)`,
        'line_items[0][quantity]': '1',
        'metadata[organizationId]': String(org.id),
        'metadata[planTier]': planTier,
      });

      const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${stripeSecret}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
      });

      const stripeJson = (await stripeRes.json()) as {
        id?: string;
        url?: string;
        error?: { message?: string };
      };

      if (!stripeRes.ok || !stripeJson.url) {
        res.status(502).json({
          error: stripeJson.error?.message || 'Stripe Checkout session creation failed',
        });
        return;
      }

      res.json({ mode: 'stripe_redirect', checkoutUrl: stripeJson.url });
      return;
    }

    // Preview / Test-mode instant subscription state transition persisted in PostgreSQL
    const subscription = await updateSubscriptionPlan(
      org.id,
      planTier,
      billingCycle,
      `cus_preview_${org.id}`,
    );

    res.json({ mode: 'preview_activated', subscription });
  } catch (error) {
    console.error('POST /api/billing/checkout failed:', error);
    res.status(500).json({ error: 'Checkout processing failed' });
  }
});

app.get('/api/admin/overview', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { user } = await getOrCreateWorkspace(
      req.user!.uid,
      req.user!.email ?? '',
      typeof req.user!.name === 'string' ? req.user!.name : '',
    );

    if (user.role !== 'admin') {
      res.status(403).json({ error: 'Admin access required' });
      return;
    }

    const overview = await getAdminOverview();
    res.json(overview);
  } catch (error) {
    console.error('GET /api/admin/overview failed:', error);
    res.status(500).json({ error: 'Failed to load admin console' });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ClearCert server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
